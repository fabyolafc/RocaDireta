import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'

import { authService } from '../services/authService'
import { ApiError, setAuthToken, setUnauthorizedHandler } from '../services/httpClient'
import type { AuthResponse, RegisterPayload, User } from '../types/auth'
import { AuthContext, type AuthContextValue, type AuthStatus } from './authContext'

// O token fica no localStorage para sobreviver a recarregamentos. O conteúdo
// de usuários nunca é renderizado como HTML, o que reduz o risco de XSS.
// A troca por cookie httpOnly está registrada como melhoria futura no README.
const TOKEN_KEY = 'rocadireta.token'

function readStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(readStoredToken)
  const [user, setUser] = useState<User | null>(null)
  const [status, setStatus] = useState<AuthStatus>(token ? 'loading' : 'anonymous')
  const [sessionExpired, setSessionExpired] = useState(false)

  const clearSession = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY)
    setAuthToken(null)
    setToken(null)
    setUser(null)
    setStatus('anonymous')
  }, [])

  const startSession = useCallback(({ token: newToken, user: newUser }: AuthResponse) => {
    localStorage.setItem(TOKEN_KEY, newToken)
    setAuthToken(newToken)
    setToken(newToken)
    setUser(newUser)
    setSessionExpired(false)
    setStatus('authenticated')
  }, [])

  // Qualquer 401 numa requisição autenticada encerra a sessão uma única vez,
  // sem loop de redirecionamento: a rota protegida só manda para /entrar.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      setSessionExpired(true)
      clearSession()
    })
    return () => setUnauthorizedHandler(null)
  }, [clearSession])

  // Ao abrir o app com token salvo, confirma com a API quem é o usuário.
  useEffect(() => {
    if (!token || user) return
    let cancelled = false
    setAuthToken(token)
    authService
      .me()
      .then(({ user: me }) => {
        if (cancelled) return
        setUser(me)
        setStatus('authenticated')
      })
      .catch((err: unknown) => {
        if (cancelled) return
        // 401 já foi tratado pelo handler; outros erros (rede) também
        // deixam o usuário deslogado, mas sem apagar o token salvo.
        if (!(err instanceof ApiError && err.status === 401)) {
          setAuthToken(null)
          setStatus('anonymous')
        }
      })
    return () => {
      cancelled = true
    }
  }, [token, user])

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      sessionExpired,
      login: async (email, password) => startSession(await authService.login(email, password)),
      register: async (payload: RegisterPayload) => startSession(await authService.register(payload)),
      logout: clearSession,
    }),
    [status, user, sessionExpired, startSession, clearSession],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

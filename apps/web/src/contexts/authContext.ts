import { createContext, useContext } from 'react'

import type { RegisterPayload, User } from '../types/auth'

export type AuthStatus = 'loading' | 'authenticated' | 'anonymous'

export interface AuthContextValue {
  status: AuthStatus
  user: User | null
  /** true quando a sessão anterior caiu por expiração (para avisar na tela de login). */
  sessionExpired: boolean
  login(email: string, password: string): Promise<void>
  register(payload: RegisterPayload): Promise<void>
  logout(): void
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth precisa estar dentro de <AuthProvider>.')
  return value
}

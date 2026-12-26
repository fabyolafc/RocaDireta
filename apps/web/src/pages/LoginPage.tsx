import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'

import { TextField } from '../components/FormField'
import { AuthShell } from '../components/AuthShell'
import { Alert, Button } from '../components/ui'
import { useAuth } from '../contexts/authContext'
import { usePageTitle } from '../hooks/usePageTitle'
import { ApiError } from '../services/httpClient'
import { ACCOUNT_DELETED_PARAM } from '../components/PrivacyCard'

/** Estado vindo da rota protegida (from) ou do cadastro recém-feito (registeredEmail). */
function readLoginState(state: unknown): {
  from?: string
  registeredEmail?: string
  passwordReset?: boolean
  avatarFailed?: boolean
} {
  if (typeof state !== 'object' || state === null) return {}
  const passwordReset = 'passwordReset' in state && state.passwordReset === true
  const avatarFailed = 'avatarFailed' in state && state.avatarFailed === true
  const from = 'from' in state && typeof state.from === 'string' && state.from.startsWith('/') ? state.from : undefined
  const registeredEmail =
    'registeredEmail' in state && typeof state.registeredEmail === 'string' ? state.registeredEmail : undefined
  return { from, registeredEmail, passwordReset, avatarFailed }
}

export function LoginPage() {
  usePageTitle('Entrar')
  const { status, login, sessionExpired } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const { from, registeredEmail, passwordReset, avatarFailed } = readLoginState(location.state)
  const accountDeleted = new URLSearchParams(location.search).has(ACCOUNT_DELETED_PARAM)
  // Depois de entrar: volta para a página protegida que a pessoa tentou abrir, ou vai para o início.
  const destination = from ?? '/'

  const [email, setEmail] = useState(registeredEmail ?? '')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  if (status === 'authenticated') return <Navigate to={destination} replace />

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      await login(email, password)
      navigate(destination, { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível entrar. Tente novamente.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthShell>
        <h1 className="mb-1 text-3xl font-extrabold tracking-tight text-stone-900">Entrar</h1>
        <p className="mb-6 text-sm text-stone-600">Acesse sua conta no RoçaDireta.</p>

        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
          {registeredEmail && !error && (
            <Alert tone="success">Conta criada! Agora entre com seu e-mail e senha.</Alert>
          )}
          {passwordReset && !error && <Alert tone="success">Senha alterada! Entre com a senha nova.</Alert>}
          {accountDeleted && !error && (
            <Alert tone="success">Sua conta foi excluída e seus dados pessoais foram apagados.</Alert>
          )}
          {avatarFailed && !error && (
            <Alert tone="error">A foto de perfil não foi enviada. Depois de entrar, adicione em "Minha conta".</Alert>
          )}
          {sessionExpired && !error && <Alert tone="info">Sua sessão expirou. Entre novamente.</Alert>}
          {error && <Alert tone="error">{error}</Alert>}

          <TextField
            label="E-mail"
            type="email"
            autoComplete="email"
            inputMode="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <TextField
            label="Senha"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <Link to="/esqueci-senha" className="-mt-2 self-end text-sm font-semibold text-brand-800 hover:underline">
            Esqueci minha senha
          </Link>

          <Button type="submit" loading={submitting}>
            Entrar
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-stone-600">
          Ainda não tem conta?{' '}
          <Link to="/cadastro" className="font-semibold text-brand-800 underline">
            Criar conta
          </Link>
        </p>
    </AuthShell>
  )
}

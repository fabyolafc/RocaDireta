import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'

import { TextField } from '../components/FormField'
import { AuthShell } from '../components/AuthShell'
import { Alert, Button } from '../components/ui'
import { useAuth } from '../contexts/authContext'
import { ApiError } from '../services/httpClient'

export function LoginPage() {
  const { status, login, sessionExpired } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? '/minha-conta'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  if (status === 'authenticated') return <Navigate to={from} replace />

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      await login(email, password)
      navigate(from, { replace: true })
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

          <Button type="submit" loading={submitting}>
            Entrar
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-stone-600">
          Ainda não tem conta?{' '}
          <Link to="/cadastro" className="font-semibold text-green-800 underline">
            Criar conta
          </Link>
        </p>
    </AuthShell>
  )
}

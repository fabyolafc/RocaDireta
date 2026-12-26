import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'

import { AuthShell } from '../components/AuthShell'
import { TextField } from '../components/FormField'
import { Alert, Button } from '../components/ui'
import { usePageTitle } from '../hooks/usePageTitle'
import { authService } from '../services/authService'
import { ApiError } from '../services/httpClient'

export function ForgotPasswordPage() {
  usePageTitle('Esqueci minha senha')
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const value = email.trim()
    if (!/^\S+@\S+\.\S+$/.test(value)) {
      setError('Informe um e-mail válido.')
      return
    }
    setError(null)
    setSubmitting(true)
    try {
      await authService.forgotPassword(value)
      setSentTo(value)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível enviar agora. Tente novamente.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthShell>
      <h1 className="mb-1 text-3xl font-extrabold text-stone-900">Esqueci minha senha</h1>
      {sentTo ? (
        <div className="mt-4 flex flex-col gap-4">
          <Alert tone="success">
            Se houver uma conta com <strong>{sentTo}</strong>, enviamos um link para criar uma senha nova. Ele vale
            por 30 minutos.
          </Alert>
          <p className="text-sm text-stone-600">
            Não chegou? Confira a caixa de spam. Você pode pedir outro link daqui a 1 minuto.
          </p>
          <Button variant="secondary" onClick={() => setSentTo(null)}>
            Pedir outro link
          </Button>
        </div>
      ) : (
        <>
          <p className="mb-6 text-sm text-stone-600">
            Informe o e-mail da sua conta e enviaremos um link para você criar uma senha nova.
          </p>
          <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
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
            <Button type="submit" loading={submitting}>
              Enviar link
            </Button>
          </form>
        </>
      )}
      <p className="mt-6 text-center text-sm text-stone-600">
        Lembrou a senha?{' '}
        <Link to="/entrar" className="font-semibold text-brand-800 underline">
          Entrar
        </Link>
      </p>
    </AuthShell>
  )
}

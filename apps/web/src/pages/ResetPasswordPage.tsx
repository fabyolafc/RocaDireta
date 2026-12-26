import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'

import { AuthShell } from '../components/AuthShell'
import { TextField } from '../components/FormField'
import { Alert, Button } from '../components/ui'
import { usePageTitle } from '../hooks/usePageTitle'
import { authService } from '../services/authService'
import { ApiError } from '../services/httpClient'

/** Token do fragmento (#token=...): o fragmento nunca é enviado a servidores. */
function readTokenFromHash(): string | null {
  return window.location.hash.match(/token=([A-Za-z0-9_-]+)/)?.[1] ?? null
}

export function ResetPasswordPage() {
  usePageTitle('Criar senha nova')
  const navigate = useNavigate()
  const [token] = useState(readTokenFromHash)
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [linkInvalid, setLinkInvalid] = useState(token === null)
  const [submitting, setSubmitting] = useState(false)

  // Tira o token da barra de endereço: não fica no histórico nem vai junto se a pessoa copiar o link.
  useEffect(() => {
    if (window.location.hash) window.history.replaceState(window.history.state, '', window.location.pathname)
  }, [])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!token) return
    const errors: Record<string, string> = {}
    if (password.length < 8) errors.password = 'A senha deve ter pelo menos 8 caracteres.'
    if (confirm !== password) errors.confirm = 'As senhas não são iguais.'
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) return

    setError(null)
    setSubmitting(true)
    try {
      await authService.resetPassword(token, password)
      navigate('/entrar', { replace: true, state: { passwordReset: true } })
    } catch (err) {
      if (err instanceof ApiError && err.code === 'INVALID_RESET_TOKEN') setLinkInvalid(true)
      else if (err instanceof ApiError) {
        setFieldErrors(err.fieldErrors())
        setError(err.message)
      } else setError('Não foi possível trocar a senha. Tente novamente.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthShell>
      <h1 className="mb-1 text-3xl font-extrabold text-stone-900">Criar senha nova</h1>
      {linkInvalid ? (
        <div className="mt-4 flex flex-col gap-4">
          <Alert tone="error">Este link é inválido ou expirou. Os links valem por 30 minutos e só funcionam uma vez.</Alert>
          <Link
            to="/esqueci-senha"
            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-brand-800 px-5 py-2.5 font-semibold text-white hover:bg-brand-900"
          >
            Pedir um novo link
          </Link>
        </div>
      ) : (
        <>
          <p className="mb-6 text-sm text-stone-600">Escolha uma senha com pelo menos 8 caracteres.</p>
          <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
            {error && <Alert tone="error">{error}</Alert>}
            <TextField
              label="Nova senha"
              type="password"
              autoComplete="new-password"
              required
              value={password}
              error={fieldErrors.password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <TextField
              label="Confirme a nova senha"
              type="password"
              autoComplete="new-password"
              required
              value={confirm}
              error={fieldErrors.confirm}
              onChange={(e) => setConfirm(e.target.value)}
            />
            <Button type="submit" loading={submitting}>
              Salvar senha nova
            </Button>
          </form>
        </>
      )}
    </AuthShell>
  )
}

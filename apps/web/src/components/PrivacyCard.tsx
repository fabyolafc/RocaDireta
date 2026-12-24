import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'

import { useAuth } from '../contexts/authContext'
import { authService } from '../services/authService'
import { ApiError } from '../services/httpClient'
import { TextField } from './FormField'
import { Alert, Button, Card } from './ui'

/** Marca na URL do login que a conta acabou de ser excluída (mostra o aviso). */
export const ACCOUNT_DELETED_PARAM = 'conta-excluida'

/** Direitos da LGPD pela própria conta: baixar os dados e excluir a conta. */
export function PrivacyCard() {
  const { user, logout } = useAuth()
  const [exporting, setExporting] = useState(false)
  const [exportError, setExportError] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [password, setPassword] = useState('')
  const [fieldError, setFieldError] = useState<string | undefined>()
  const [error, setError] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  async function handleExport() {
    setExportError(null)
    setExporting(true)
    try {
      const data = await authService.exportMyData()
      // A biblioteca de PDF só é carregada quando alguém pede o arquivo.
      const { downloadAccountPdf } = await import('../utils/accountPdf')
      await downloadAccountPdf(data, user?.avatarId ? authService.avatarUrl(user.avatarId) : null)
    } catch (err) {
      setExportError(err instanceof ApiError ? err.message : 'Não foi possível baixar seus dados. Tente novamente.')
    } finally {
      setExporting(false)
    }
  }

  function cancel() {
    setConfirming(false)
    setPassword('')
    setFieldError(undefined)
    setError(null)
  }

  async function handleDelete(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!password) {
      setFieldError('Informe sua senha.')
      return
    }
    setFieldError(undefined)
    setError(null)
    setDeleting(true)
    try {
      await authService.deleteAccount(password)
      logout()
      // Recarrega no login: a página atual é protegida (redirecionaria sem o
      // aviso) e nada da conta excluída fica na memória do app.
      window.location.replace(`/entrar?${ACCOUNT_DELETED_PARAM}`)
    } catch (err) {
      if (err instanceof ApiError) {
        const fields = err.fieldErrors()
        setFieldError(fields.password)
        if (!fields.password) setError(err.message)
      } else setError('Não foi possível excluir a conta. Tente novamente.')
      setDeleting(false)
    }
  }

  return (
    <Card>
      <h2 className="text-lg font-semibold text-stone-900">Seus dados e privacidade</h2>
      <p className="mt-1 text-sm text-stone-600">
        Veja como tratamos seus dados na{' '}
        <Link to="/privacidade" className="font-semibold text-brand-800 underline">
          Política de privacidade
        </Link>
        .
      </p>

      <div className="mt-5 flex flex-col gap-2 border-t border-stone-100 pt-4">
        <h3 className="font-semibold text-stone-900">Baixar meus dados</h3>
        <p className="text-sm text-stone-600">
          Um documento em PDF, fácil de ler e imprimir, com sua foto, conta, perfil, anúncios, demandas, ofertas, pedidos,
          avaliações, favoritos e mensagens que você enviou.
        </p>
        {exportError && <Alert tone="error">{exportError}</Alert>}
        <div>
          <Button variant="secondary" loading={exporting} onClick={handleExport}>
            Baixar meus dados
          </Button>
        </div>
      </div>

      <div className="mt-5 flex flex-col gap-2 border-t border-stone-100 pt-4">
        <h3 className="font-semibold text-red-800">Excluir minha conta</h3>
        <ul className="ml-5 list-disc text-sm text-stone-700">
          <li>Seu nome, e-mail, telefone, foto e perfil são apagados, e seus anúncios saem do ar.</li>
          <li>Demandas abertas são canceladas e ofertas pendentes, retiradas.</li>
          <li>
            Pedidos antigos continuam no histórico da outra pessoa, com o nome &quot;Conta excluída&quot; no lugar do
            seu.
          </li>
          <li>Com pedido em andamento, conclua ou cancele antes. Não dá para desfazer a exclusão.</li>
        </ul>
        {!confirming ? (
          <div>
            <Button variant="secondary" onClick={() => setConfirming(true)}>
              Excluir minha conta
            </Button>
          </div>
        ) : (
          <form onSubmit={handleDelete} noValidate className="mt-2 flex flex-col gap-3">
            {error && <Alert tone="error">{error}</Alert>}
            <TextField
              label="Confirme com sua senha"
              type="password"
              autoComplete="current-password"
              value={password}
              error={fieldError}
              onChange={(e) => setPassword(e.target.value)}
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={deleting}
                className="min-h-12 rounded-xl bg-red-700 px-4 py-2.5 font-semibold text-white hover:bg-red-800 focus:outline-none focus:ring-4 focus:ring-amber-300 disabled:opacity-60"
              >
                {deleting ? 'Excluindo…' : 'Excluir definitivamente'}
              </button>
              <Button type="button" variant="secondary" onClick={cancel}>
                Cancelar
              </Button>
            </div>
          </form>
        )}
      </div>
    </Card>
  )
}

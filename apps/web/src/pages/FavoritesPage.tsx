import { useState } from 'react'
import { Link } from 'react-router'

import { Pagination } from '../components/Pagination'
import { EmptyView, ErrorView, LoadingView } from '../components/StateViews'
import { Alert } from '../components/ui'
import { UserAvatar } from '../components/UserAvatar'
import { usePagedList } from '../hooks/usePagedList'
import { usePageTitle } from '../hooks/usePageTitle'
import { ApiError } from '../services/httpClient'
import { reputationService } from '../services/reputationService'

/** Produtores salvos pelo comprador, com atalho para o perfil de cada um. */
export function FavoritesPage() {
  usePageTitle('Produtores favoritos')
  const { state, reload, goToPage } = usePagedList(reputationService.favorites, 'favorites')
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function remove(producerId: string) {
    setBusy(producerId)
    setError(null)
    try {
      await reputationService.removeFavorite(producerId)
      reload()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível remover dos favoritos.')
    } finally {
      setBusy(null)
    }
  }

  const items = state.status === 'success' ? state.data.items : []

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-3xl text-stone-900">Produtores favoritos</h1>
        <p className="text-stone-600">Quem você salvou para comprar de novo.</p>
      </div>
      {error && <Alert tone="error">{error}</Alert>}
      {state.status === 'loading' && <LoadingView />}
      {state.status === 'error' && <ErrorView message={state.error.message} onRetry={reload} />}
      {state.status === 'success' && items.length === 0 && (
        <EmptyView title="Você ainda não salvou nenhum produtor.">
          Abra o perfil de um produtor e toque em “Salvar produtor”.{' '}
          <Link to="/produtos" className="font-semibold text-brand-800 underline">
            Ver produtos
          </Link>
        </EmptyView>
      )}
      {items.length > 0 && (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((producer) => (
            <li key={producer.id} className="flex flex-col gap-3 rounded-2xl border border-ink/10 bg-white p-5 shadow-feira">
              <Link to={`/produtores/${producer.id}`} className="flex items-center gap-3 rounded-lg focus-visible:outline-2 focus-visible:outline-brand-800">
                <UserAvatar avatarId={producer.avatarId} name={producer.firstName} className="size-14 text-xl" />
                <span className="min-w-0">
                  <span className="block font-semibold text-stone-900 underline-offset-2 hover:underline">
                    {producer.farmName ?? producer.firstName}
                  </span>
                  <span className="block text-sm text-stone-600">
                    {producer.city}–{producer.state}
                  </span>
                </span>
              </Link>
              <button
                type="button"
                onClick={() => void remove(producer.id)}
                disabled={busy === producer.id}
                className="self-start text-sm font-semibold text-red-800 underline disabled:opacity-60"
              >
                {busy === producer.id ? 'Removendo…' : 'Remover dos favoritos'}
              </button>
            </li>
          ))}
        </ul>
      )}
      {state.status === 'success' && <Pagination data={state.data} onChange={goToPage} />}
    </div>
  )
}

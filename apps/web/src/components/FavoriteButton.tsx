import { useState } from 'react'

import { ApiError } from '../services/httpClient'
import { reputationService } from '../services/reputationService'

/**
 * Salvar/remover o produtor dos favoritos. Só aparece para comprador logado
 * (o servidor também confere o papel). Começa com o valor vindo do perfil.
 */
export function FavoriteButton({ producerId, initial }: { producerId: string; initial: boolean }) {
  const [favorite, setFavorite] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function toggle() {
    setBusy(true)
    setError(null)
    try {
      if (favorite) await reputationService.removeFavorite(producerId)
      else await reputationService.addFavorite(producerId)
      setFavorite(!favorite)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível atualizar os favoritos.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={() => void toggle()}
        disabled={busy}
        aria-pressed={favorite}
        className={`inline-flex min-h-11 items-center gap-2 rounded-xl border px-4 py-2 text-sm font-bold shadow-feira-sm transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-800 disabled:opacity-60 ${
          favorite ? 'border-red-200 bg-red-50 text-red-800' : 'border-stone-300 bg-white text-stone-900 hover:bg-stone-50'
        }`}
      >
        <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
          <path
            d="M12 20.5s-7.5-4.6-9.3-9.2C1.4 8 3.6 4.5 7.1 4.5c2 0 3.6 1.1 4.9 2.8 1.3-1.7 2.9-2.8 4.9-2.8 3.5 0 5.7 3.5 4.4 6.8-1.8 4.6-9.3 9.2-9.3 9.2z"
            fill={favorite ? 'currentColor' : 'none'}
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </svg>
        {favorite ? 'Nos seus favoritos' : 'Salvar produtor'}
      </button>
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  )
}

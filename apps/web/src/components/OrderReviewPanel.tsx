import { useState, type FormEvent } from 'react'

import { useConfirm } from '../contexts/confirmContext'
import { useAsync } from '../hooks/useAsync'
import { ApiError } from '../services/httpClient'
import { reputationService } from '../services/reputationService'
import type { OrderReviews, Review } from '../types/reputation'
import { ReviewItem } from './ReviewList'
import { StarInput } from './Stars'
import { ErrorView, LoadingView } from './StateViews'
import { Alert, Button } from './ui'

/** Avaliação depois do pedido concluído: o comprador avalia o produtor e pode editar ou excluir. */
export function OrderReviewPanel({ orderId, otherLabel }: { orderId: string; otherLabel: string }) {
  const { state, reload } = useAsync(() => reputationService.orderReviews(orderId), orderId)
  const [saved, setSaved] = useState<OrderReviews | null>(null)
  const confirm = useConfirm()
  const [editing, setEditing] = useState(false)
  const [removing, setRemoving] = useState(false)
  const [removeError, setRemoveError] = useState<string | null>(null)

  function save(reviews: OrderReviews) {
    setSaved(reviews)
    setEditing(false)
  }

  async function remove() {
    const confirmed = await confirm({
      title: 'Excluir sua avaliação?',
      description: 'A nota deixa de contar para o produtor. Você pode avaliar este pedido de novo depois.',
      confirmLabel: 'Excluir',
    })
    if (!confirmed) return
    setRemoveError(null)
    setRemoving(true)
    try {
      save((await reputationService.removeReview(orderId)).reviews)
    } catch (err) {
      setRemoveError(err instanceof ApiError ? err.message : 'Não foi possível excluir a avaliação.')
    } finally {
      setRemoving(false)
    }
  }

  const body = () => {
    if (state.status === 'loading') return <LoadingView label="Carregando avaliações…" />
    if (state.status === 'error') return <ErrorView message={state.error.message} onRetry={reload} />
    const reviews = saved ?? state.data.reviews
    return (
      <div className="flex flex-col gap-4">
        {reviews.canReview && <ReviewForm orderId={orderId} otherLabel={otherLabel} onSaved={save} />}
        {reviews.mine && editing && (
          <ReviewForm
            orderId={orderId}
            otherLabel={otherLabel}
            initial={reviews.mine}
            onSaved={save}
            onCancel={() => setEditing(false)}
          />
        )}
        {reviews.mine && !editing && (
          <div>
            <h3 className="mb-1 text-sm font-semibold text-stone-600">Sua avaliação de {otherLabel}</h3>
            <ReviewItem review={reviews.mine} author="Você" />
            {removeError && (
              <div className="mt-3">
                <Alert tone="error">{removeError}</Alert>
              </div>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                type="button"
                variant="secondary"
                disabled={removing}
                onClick={() => {
                  setRemoveError(null)
                  setEditing(true)
                }}
              >
                Editar avaliação
              </Button>
              <Button type="button" variant="secondary" loading={removing} onClick={() => void remove()}>
                Excluir avaliação
              </Button>
            </div>
          </div>
        )}
        {reviews.theirs && (
          <div>
            <h3 className="mb-1 text-sm font-semibold text-stone-600">Avaliação que você recebeu</h3>
            <ReviewItem review={reviews.theirs} />
          </div>
        )}
        {!reviews.canReview && !reviews.mine && !reviews.theirs && (
          <p className="text-sm text-stone-600">O comprador ainda não avaliou este pedido.</p>
        )}
      </div>
    )
  }

  return (
    <section aria-labelledby="avaliacao-pedido" className="flex flex-col gap-3 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
      <h2 id="avaliacao-pedido" className="font-bold text-stone-900">
        Avaliação
      </h2>
      {body()}
    </section>
  )
}

function ReviewForm({
  orderId,
  otherLabel,
  initial,
  onSaved,
  onCancel,
}: {
  orderId: string
  otherLabel: string
  /** Avaliação que está sendo editada; sem ela, o formulário cria uma nova. */
  initial?: Review
  onSaved: (reviews: OrderReviews) => void
  onCancel?: () => void
}) {
  const [rating, setRating] = useState(initial?.rating ?? 0)
  const [comment, setComment] = useState(initial?.comment ?? '')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [ratingError, setRatingError] = useState<string | undefined>()

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (rating < 1) {
      setRatingError('Escolha uma nota de 1 a 5 estrelas.')
      return
    }
    setRatingError(undefined)
    setError(null)
    setSending(true)
    try {
      const payload = { rating, ...(comment.trim() ? { comment: comment.trim() } : {}) }
      const { reviews } = initial
        ? await reputationService.updateReview(orderId, payload)
        : await reputationService.review(orderId, payload)
      onSaved(reviews)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível salvar a avaliação.')
      setSending(false)
    }
  }

  return (
    <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-3" noValidate>
      <p className="text-sm text-stone-700">Como foi negociar com {otherLabel}? Sua avaliação ajuda outras pessoas a escolher.</p>
      {error && <Alert tone="error">{error}</Alert>}
      <StarInput value={rating} onChange={setRating} error={ratingError} />
      <div>
        <label htmlFor="review-comment" className="mb-1 block text-sm font-semibold text-stone-800">
          Comentário (opcional)
        </label>
        <textarea
          id="review-comment"
          rows={3}
          maxLength={1000}
          placeholder="Qualidade, pontualidade, atendimento…"
          className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-base text-stone-900 focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/30"
          value={comment}
          onChange={(e) => setComment(e.target.value)}
        />
        <p className="mt-1 text-xs text-stone-500">{comment.length}/1000</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={sending}>
          {initial ? 'Salvar alterações' : 'Enviar avaliação'}
        </Button>
        {onCancel && (
          <Button type="button" variant="secondary" disabled={sending} onClick={onCancel}>
            Cancelar
          </Button>
        )}
      </div>
    </form>
  )
}

import type { Review } from '../types/reputation'
import { StarRating } from './Stars'

const dateFormat = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium', timeZone: 'America/Sao_Paulo' })

export function ReviewItem({ review, author }: { review: Review; author?: string }) {
  return (
    <article className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-2">
        <StarRating value={review.rating} size="sm" />
        <span className="text-sm font-semibold text-stone-900">{author ?? review.reviewerFirstName}</span>
        <span className="text-xs text-stone-500">
          {dateFormat.format(new Date(review.createdAt))}
          {review.editedAt && ' · editada'}
        </span>
      </div>
      {/* Texto puro: o React escapa o conteúdo, nada de HTML do usuário. */}
      {review.comment && <p className="whitespace-pre-line text-sm text-stone-700">{review.comment}</p>}
    </article>
  )
}

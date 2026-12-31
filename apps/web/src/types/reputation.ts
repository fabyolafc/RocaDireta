import type { Product } from './product'

/** Produtor com os dados públicos mínimos (sem e-mail nem telefone). */
export type Producer = Product['producer']

export interface Review {
  id: string
  /** Nota inteira de 1 a 5. */
  rating: number
  comment: string | null
  /** O autor aparece só pelo primeiro nome. */
  reviewerFirstName: string
  createdAt: string
  editedAt: string | null
}

/** Avaliações de um pedido do ponto de vista de quem participa dele. */
export interface OrderReviews {
  /** Feita por mim (comprador). */
  mine: Review | null
  /** Recebida por mim (produtor). */
  theirs: Review | null
  canReview: boolean
}

export interface RatingSummary {
  /** Média com uma casa decimal; null sem avaliações. */
  average: number | null
  count: number
}

export type ProducerProfile = Producer & {
  rating: RatingSummary
  /** Só para comprador logado; null para os demais. */
  isFavorite: boolean | null
}

export interface ReviewPayload {
  rating: number
  comment?: string
}

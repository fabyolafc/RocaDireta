import type { ProductProducer } from './product.js'

/** Avaliação como a API devolve: o autor aparece só pelo primeiro nome. */
export interface Review {
  id: string
  /** Nota inteira de 1 a 5. */
  rating: number
  comment: string | null
  reviewerFirstName: string
  createdAt: Date
  /** Última edição pelo autor; null se nunca foi editada. */
  editedAt: Date | null
}

/** Avaliações de um pedido do ponto de vista de quem participa dele. */
export interface OrderReviews {
  /** A avaliação que eu, comprador, fiz; sempre null para o produtor. */
  mine: Review | null
  /** A avaliação que eu, produtor, recebi; sempre null para o comprador. */
  theirs: Review | null
  /** Sou o comprador, o pedido foi concluído e ainda não avaliei. */
  canReview: boolean
}

export interface RatingSummary {
  /** Média com uma casa decimal; null sem avaliações. */
  average: number | null
  count: number
}

/** Perfil público do produtor: dados mínimos, nota e se é favorito de quem vê. */
export type ProducerProfile = ProductProducer & {
  rating: RatingSummary
  /** Só para comprador logado; null para os demais. */
  isFavorite: boolean | null
}

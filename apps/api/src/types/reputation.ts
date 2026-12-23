import type { ProductProducer } from './product.js'

/** Avaliação como a API devolve: o autor aparece só pelo primeiro nome. */
export interface Review {
  id: string
  /** Nota inteira de 1 a 5. */
  rating: number
  comment: string | null
  reviewerFirstName: string
  createdAt: Date
}

/** Avaliações de um pedido do ponto de vista de quem participa dele. */
export interface OrderReviews {
  /** A avaliação que eu fiz da outra parte. */
  mine: Review | null
  /** A avaliação que a outra parte fez de mim. */
  theirs: Review | null
  /** Pedido concluído e ainda sem avaliação minha. */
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

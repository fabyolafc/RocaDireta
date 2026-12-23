import type { OrderRepository } from '../repositories/orderRepository.js'
import type { ReviewRecord, ReviewRepository } from '../repositories/reviewRepository.js'
import type { CreateReviewInput } from '../schemas/reputation.js'
import type { AuthContext } from '../types/auth.js'
import type { OrderRecord } from '../types/order.js'
import type { OrderReviews, Review } from '../types/reputation.js'
import { conflict, notFound } from '../utils/errors.js'

export const REVIEW_ONLY_COMPLETED = 'Só é possível avaliar um pedido concluído.'

/** Formato público: sem ids de usuário nem do pedido. */
export function toReview(record: ReviewRecord): Review {
  return {
    id: record.id,
    rating: record.rating,
    comment: record.comment,
    reviewerFirstName: record.reviewerFirstName,
    createdAt: record.createdAt,
  }
}

export function createReviewService(orders: OrderRepository, reviews: ReviewRepository) {
  /** Pedido de quem participa; para os demais, 404 (não revela que existe). */
  async function findForParty(auth: AuthContext, orderId: string): Promise<OrderRecord> {
    const order = await orders.findById(orderId)
    if (!order || (order.buyerId !== auth.userId && order.producerId !== auth.userId)) {
      throw notFound('Pedido não encontrado.')
    }
    return order
  }

  async function state(order: OrderRecord, userId: string): Promise<OrderReviews> {
    const list = await reviews.listForOrder(order.id)
    const mine = list.find((r) => r.reviewerId === userId)
    const theirs = list.find((r) => r.reviewerId !== userId)
    return {
      mine: mine ? toReview(mine) : null,
      theirs: theirs ? toReview(theirs) : null,
      canReview: order.status === 'COMPLETED' && !mine,
    }
  }

  return {
    async forOrder(auth: AuthContext, orderId: string): Promise<OrderReviews> {
      return state(await findForParty(auth, orderId), auth.userId)
    },

    /** Cada parte avalia a outra, uma vez, depois que o pedido foi concluído. */
    async create(auth: AuthContext, orderId: string, input: CreateReviewInput): Promise<OrderReviews> {
      const order = await findForParty(auth, orderId)
      if (order.status !== 'COMPLETED') throw conflict(REVIEW_ONLY_COMPLETED)
      // O avaliado sai do pedido, nunca do corpo da requisição.
      const reviewedUserId = order.buyerId === auth.userId ? order.producerId : order.buyerId
      await reviews.create({ orderId: order.id, reviewerId: auth.userId, reviewedUserId, ...input })
      return state(order, auth.userId)
    },
  }
}

export type ReviewService = ReturnType<typeof createReviewService>

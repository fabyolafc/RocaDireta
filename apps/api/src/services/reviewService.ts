import type { OrderRepository } from '../repositories/orderRepository.js'
import type { ReviewRecord, ReviewRepository } from '../repositories/reviewRepository.js'
import type { ReviewInput } from '../schemas/reputation.js'
import type { AuthContext } from '../types/auth.js'
import type { OrderRecord } from '../types/order.js'
import type { OrderReviews, Review } from '../types/reputation.js'
import { conflict, forbidden, notFound } from '../utils/errors.js'

export const REVIEW_ONLY_COMPLETED = 'Só é possível avaliar um pedido concluído.'
export const REVIEW_ONLY_BUYER = 'Só o comprador avalia o pedido.'
export const REVIEW_NOT_FOUND = 'Avaliação não encontrada.'

/** Formato público: sem ids de usuário nem do pedido. */
export function toReview(record: ReviewRecord): Review {
  return {
    id: record.id,
    rating: record.rating,
    comment: record.comment,
    reviewerFirstName: record.reviewerFirstName,
    createdAt: record.createdAt,
    editedAt: record.editedAt,
  }
}

export function createReviewService(
  orders: OrderRepository,
  reviews: ReviewRepository,
  now: () => Date = () => new Date(),
) {
  /** Pedido de quem participa; para os demais, 404 (não revela que existe). */
  async function findForParty(auth: AuthContext, orderId: string): Promise<OrderRecord> {
    const order = await orders.findById(orderId)
    if (!order || (order.buyerId !== auth.userId && order.producerId !== auth.userId)) {
      throw notFound('Pedido não encontrado.')
    }
    return order
  }

  async function state(order: OrderRecord, userId: string): Promise<OrderReviews> {
    // Só vale a avaliação do comprador. As que produtores fizeram antes desta
    // regra continuam no banco, mas não aparecem mais no pedido.
    const list = await reviews.listForOrder(order.id)
    const record = list.find((r) => r.reviewerId === order.buyerId)
    const review = record ? toReview(record) : null
    const isBuyer = order.buyerId === userId
    return {
      mine: isBuyer ? review : null,
      theirs: isBuyer ? null : review,
      canReview: isBuyer && order.status === 'COMPLETED' && !review,
    }
  }

  /** Pedido em que o usuário é o comprador; o produtor do pedido recebe 403. */
  async function findForBuyer(auth: AuthContext, orderId: string): Promise<OrderRecord> {
    const order = await findForParty(auth, orderId)
    if (order.buyerId !== auth.userId) throw forbidden(REVIEW_ONLY_BUYER)
    return order
  }

  return {
    async forOrder(auth: AuthContext, orderId: string): Promise<OrderReviews> {
      return state(await findForParty(auth, orderId), auth.userId)
    },

    /** O comprador avalia o produtor, uma vez, depois que o pedido foi concluído. */
    async create(auth: AuthContext, orderId: string, input: ReviewInput): Promise<OrderReviews> {
      const order = await findForBuyer(auth, orderId)
      if (order.status !== 'COMPLETED') throw conflict(REVIEW_ONLY_COMPLETED)
      // O avaliado sai do pedido, nunca do corpo da requisição.
      await reviews.create({
        orderId: order.id,
        reviewerId: auth.userId,
        reviewedUserId: order.producerId,
        ...input,
      })
      return state(order, auth.userId)
    },

    /** Troca a nota e o comentário (sem comentário no corpo, ele é apagado). */
    async update(auth: AuthContext, orderId: string, input: ReviewInput): Promise<OrderReviews> {
      const order = await findForBuyer(auth, orderId)
      const current = (await state(order, auth.userId)).mine
      if (!current) throw notFound(REVIEW_NOT_FOUND)
      // Salvar sem mudar nada não marca a avaliação como editada.
      if (current.rating === input.rating && current.comment === input.comment) return state(order, auth.userId)
      if (!(await reviews.update(order.id, auth.userId, input, now()))) throw notFound(REVIEW_NOT_FOUND)
      return state(order, auth.userId)
    },

    /** Apaga a avaliação; o comprador pode avaliar o pedido de novo depois. */
    async remove(auth: AuthContext, orderId: string): Promise<OrderReviews> {
      const order = await findForBuyer(auth, orderId)
      if (!(await reviews.remove(order.id, auth.userId))) throw notFound(REVIEW_NOT_FOUND)
      return state(order, auth.userId)
    },
  }
}

export type ReviewService = ReturnType<typeof createReviewService>

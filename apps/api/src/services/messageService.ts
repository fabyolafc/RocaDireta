import type { MessageRepository } from '../repositories/messageRepository.js'
import type { OrderRepository } from '../repositories/orderRepository.js'
import type { AuthContext } from '../types/auth.js'
import type { Conversation, Message, MessageRecord } from '../types/message.js'
import type { OrderRecord, OrderStatus } from '../types/order.js'
import { conflict, notFound } from '../utils/errors.js'

/** Mensagem como uma das partes vê: sem ids de usuário. */
export function toPublicMessage(record: MessageRecord, buyerId: string, userId: string): Message {
  return {
    id: record.id,
    content: record.content,
    fromMe: record.senderId === userId,
    senderRole: record.senderId === buyerId ? 'BUYER' : 'PRODUCER',
    readAt: record.readAt,
    editedAt: record.editedAt,
    deleted: record.deletedAt !== null,
    createdAt: record.createdAt,
  }
}

const toPublic = toPublicMessage

export const MESSAGE_NOT_FOUND = 'Mensagem não encontrada.'

/** Pedido recusado ou cancelado: a conversa fica só para leitura. */
const CLOSED_FOR_CHAT: readonly OrderStatus[] = ['REJECTED', 'CANCELLED']

export function createMessageService(
  orders: OrderRepository,
  messages: MessageRepository,
  now: () => Date = () => new Date(),
) {
  /** Só comprador e produtor do pedido; para os demais, 404 (não revela que existe). */
  async function findOrderForParty(auth: AuthContext, orderId: string): Promise<OrderRecord> {
    const order = await orders.findById(orderId)
    if (!order || (order.buyerId !== auth.userId && order.producerId !== auth.userId)) {
      throw notFound('Pedido não encontrado.')
    }
    return order
  }

  /** Pedido recusado ou cancelado não aceita enviar, editar nem apagar. */
  async function findOpenOrder(auth: AuthContext, orderId: string, message: string): Promise<OrderRecord> {
    const order = await findOrderForParty(auth, orderId)
    if (CLOSED_FOR_CHAT.includes(order.status)) throw conflict(message)
    return order
  }

  return {
    /** Abre a conversa: marca como lidas as mensagens recebidas e devolve o histórico. */
    async list(auth: AuthContext, orderId: string): Promise<Conversation> {
      const order = await findOrderForParty(auth, orderId)
      await messages.markRead({ orderId }, auth.userId, now())
      const records = await messages.list({ orderId })
      return {
        items: records.map((r) => toPublic(r, order.buyerId, auth.userId)),
        canSend: !CLOSED_FOR_CHAT.includes(order.status),
      }
    },

    async send(auth: AuthContext, orderId: string, content: string): Promise<Message> {
      const order = await findOpenOrder(auth, orderId, 'Este pedido foi encerrado. Não é possível enviar mensagens.')
      const record = await messages.create({ orderId }, auth.userId, content)
      return toPublic(record, order.buyerId, auth.userId)
    },

    /** Só o autor edita; mensagem da outra parte responde 404. */
    async edit(auth: AuthContext, orderId: string, messageId: string, content: string): Promise<Message> {
      const order = await findOpenOrder(auth, orderId, 'Este pedido foi encerrado. Não é possível editar mensagens.')
      const record = await messages.edit({ orderId }, messageId, auth.userId, content, now())
      if (!record) throw notFound(MESSAGE_NOT_FOUND)
      return toPublic(record, order.buyerId, auth.userId)
    },

    async remove(auth: AuthContext, orderId: string, messageId: string): Promise<Message> {
      const order = await findOpenOrder(auth, orderId, 'Este pedido foi encerrado. Não é possível excluir mensagens.')
      const record = await messages.remove({ orderId }, messageId, auth.userId, now())
      if (!record) throw notFound(MESSAGE_NOT_FOUND)
      return toPublic(record, order.buyerId, auth.userId)
    },

    async unreadByOrder(auth: AuthContext, orderIds: string[]): Promise<Map<string, number>> {
      return messages.countUnread(orderIds, auth.userId)
    },

    async unreadTotal(auth: AuthContext): Promise<number> {
      return messages.countAllUnread(auth.userId)
    },
  }
}

export type MessageService = ReturnType<typeof createMessageService>

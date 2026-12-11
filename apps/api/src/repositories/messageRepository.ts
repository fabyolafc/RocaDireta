import type { PrismaClient } from '@prisma/client'

import type { MessageRecord } from '../types/message.js'

/** Quantas mensagens mais recentes a conversa devolve a cada consulta. */
export const CONVERSATION_LIMIT = 200

export interface MessageRepository {
  create(orderId: string, senderId: string, content: string): Promise<MessageRecord>
  /** Últimas `CONVERSATION_LIMIT` mensagens do pedido, da mais antiga à mais nova. */
  listForOrder(orderId: string): Promise<MessageRecord[]>
  /** Marca como lidas as mensagens do pedido que `readerId` recebeu. */
  markRead(orderId: string, readerId: string, at: Date): Promise<void>
  /** Mensagens não lidas por pedido, recebidas por `userId`. */
  countUnread(orderIds: string[], userId: string): Promise<Map<string, number>>
  /** Total de mensagens não lidas recebidas por `userId` (em pedidos dele). */
  countAllUnread(userId: string): Promise<number>
}

export function createPrismaMessageRepository(prisma: PrismaClient): MessageRepository {
  return {
    async create(orderId, senderId, content) {
      return prisma.message.create({ data: { orderId, senderId, content } })
    },

    async listForOrder(orderId) {
      const rows = await prisma.message.findMany({
        where: { orderId },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: CONVERSATION_LIMIT,
      })
      return rows.reverse()
    },

    async markRead(orderId, readerId, at) {
      await prisma.message.updateMany({
        where: { orderId, readAt: null, senderId: { not: readerId } },
        data: { readAt: at },
      })
    },

    async countUnread(orderIds, userId) {
      if (orderIds.length === 0) return new Map()
      const groups = await prisma.message.groupBy({
        by: ['orderId'],
        where: { orderId: { in: orderIds }, readAt: null, senderId: { not: userId } },
        _count: { _all: true },
      })
      return new Map(groups.map((g) => [g.orderId, g._count._all]))
    },

    async countAllUnread(userId) {
      return prisma.message.count({
        where: {
          readAt: null,
          senderId: { not: userId },
          order: { OR: [{ buyerId: userId }, { producerId: userId }] },
        },
      })
    },
  }
}

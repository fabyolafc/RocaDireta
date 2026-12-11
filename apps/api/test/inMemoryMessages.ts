import { randomUUID } from 'node:crypto'

import { CONVERSATION_LIMIT, type MessageRepository } from '../src/repositories/messageRepository.js'
import type { MessageRecord } from '../src/types/message.js'

interface Deps {
  /** Partes de cada pedido, para contar não lidas só de pedidos do usuário. */
  orders: { all(): { id: string; buyerId: string; producerId: string }[] }
}

/** Mensagens em memória com a mesma semântica do repositório Prisma. */
export function createInMemoryMessageRepository({ orders }: Deps): MessageRepository & { all(): MessageRecord[] } {
  const messages: MessageRecord[] = []
  let tick = 0
  const now = () => new Date(Date.UTC(2026, 0, 1) + ++tick)

  const unread = (m: MessageRecord, userId: string) => m.readAt === null && m.senderId !== userId

  return {
    all: () => [...messages],

    async create(orderId, senderId, content) {
      const record: MessageRecord = { id: randomUUID(), orderId, senderId, content, readAt: null, createdAt: now() }
      messages.push(record)
      return { ...record }
    },

    async listForOrder(orderId) {
      return messages
        .filter((m) => m.orderId === orderId)
        .slice(-CONVERSATION_LIMIT)
        .map((m) => ({ ...m }))
    },

    async markRead(orderId, readerId, at) {
      for (const m of messages) if (m.orderId === orderId && unread(m, readerId)) m.readAt = at
    },

    async countUnread(orderIds, userId) {
      const counts = new Map<string, number>()
      for (const m of messages) {
        if (orderIds.includes(m.orderId) && unread(m, userId)) counts.set(m.orderId, (counts.get(m.orderId) ?? 0) + 1)
      }
      return counts
    },

    async countAllUnread(userId) {
      const mine = new Set(
        orders
          .all()
          .filter((o) => o.buyerId === userId || o.producerId === userId)
          .map((o) => o.id),
      )
      return messages.filter((m) => mine.has(m.orderId) && unread(m, userId)).length
    },
  }
}

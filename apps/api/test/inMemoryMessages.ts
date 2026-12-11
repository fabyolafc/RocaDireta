import { randomUUID } from 'node:crypto'

import { CONVERSATION_LIMIT, type MessageRepository, type Thread } from '../src/repositories/messageRepository.js'
import type { MessageRecord } from '../src/types/message.js'

interface Party {
  id: string
  buyerId: string
  producerId: string
}

interface Deps {
  /** Partes de cada pedido, para contar não lidas só de pedidos do usuário. */
  orders: { all(): Party[] }
  /** Partes de cada conversa sobre produto. */
  conversations?: { all(): Party[] }
}

/** Mensagens em memória com a mesma semântica do repositório Prisma. */
export function createInMemoryMessageRepository({
  orders,
  conversations,
}: Deps): MessageRepository & { all(): MessageRecord[] } {
  const messages: MessageRecord[] = []
  let tick = 0
  const now = () => new Date(Date.UTC(2026, 0, 1) + ++tick)

  const inThread = (m: MessageRecord, thread: Thread) =>
    'orderId' in thread ? m.orderId === thread.orderId : m.conversationId === thread.conversationId
  const unread = (m: MessageRecord, userId: string) => m.readAt === null && m.senderId !== userId
  const mine = (parties: Party[], userId: string) =>
    new Set(parties.filter((p) => p.buyerId === userId || p.producerId === userId).map((p) => p.id))

  function countBy(key: (m: MessageRecord) => string | null, ids: string[], userId: string) {
    const counts = new Map<string, number>()
    for (const m of messages) {
      const id = key(m)
      if (id && ids.includes(id) && unread(m, userId)) counts.set(id, (counts.get(id) ?? 0) + 1)
    }
    return counts
  }

  return {
    all: () => [...messages],

    async create(thread, senderId, content) {
      const record: MessageRecord = {
        id: randomUUID(),
        orderId: 'orderId' in thread ? thread.orderId : null,
        conversationId: 'conversationId' in thread ? thread.conversationId : null,
        senderId,
        content,
        readAt: null,
        createdAt: now(),
      }
      messages.push(record)
      return { ...record }
    },

    async list(thread) {
      return messages
        .filter((m) => inThread(m, thread))
        .slice(-CONVERSATION_LIMIT)
        .map((m) => ({ ...m }))
    },

    async markRead(thread, readerId, at) {
      for (const m of messages) if (inThread(m, thread) && unread(m, readerId)) m.readAt = at
    },

    async countUnread(orderIds, userId) {
      return countBy((m) => m.orderId, orderIds, userId)
    },

    async countUnreadInConversations(conversationIds, userId) {
      return countBy((m) => m.conversationId, conversationIds, userId)
    },

    async countAllUnread(userId) {
      const ids = mine(orders.all(), userId)
      return messages.filter((m) => m.orderId && ids.has(m.orderId) && unread(m, userId)).length
    },

    async countAllUnreadInConversations(userId) {
      const ids = mine(conversations?.all() ?? [], userId)
      return messages.filter((m) => m.conversationId && ids.has(m.conversationId) && unread(m, userId)).length
    },
  }
}

import type { PrismaClient } from '@prisma/client'

import type { MessageRecord } from '../types/message.js'

/** Quantas mensagens mais recentes a conversa devolve a cada consulta. */
export const CONVERSATION_LIMIT = 200

/** Onde a mensagem vive: no chat de um pedido ou numa conversa sobre produto. */
export type Thread = { orderId: string } | { conversationId: string }

/** Texto que substitui o de uma mensagem apagada (o original não é guardado). */
export const DELETED_MESSAGE = 'Mensagem apagada'

export interface MessageRepository {
  create(thread: Thread, senderId: string, content: string): Promise<MessageRecord>
  /** Troca o texto; null se não é uma mensagem de `senderId` nessa conversa ou já foi apagada. */
  edit(thread: Thread, id: string, senderId: string, content: string, at: Date): Promise<MessageRecord | null>
  /** Apaga o texto e deixa o aviso no lugar; null nos mesmos casos de `edit`. */
  remove(thread: Thread, id: string, senderId: string, at: Date): Promise<MessageRecord | null>
  /** Últimas `CONVERSATION_LIMIT` mensagens, da mais antiga à mais nova. */
  list(thread: Thread): Promise<MessageRecord[]>
  /** Marca como lidas as mensagens que `readerId` recebeu nessa conversa. */
  markRead(thread: Thread, readerId: string, at: Date): Promise<void>
  /** Não lidas por pedido, recebidas por `userId`. */
  countUnread(orderIds: string[], userId: string): Promise<Map<string, number>>
  /** Não lidas por conversa, recebidas por `userId`. */
  countUnreadInConversations(conversationIds: string[], userId: string): Promise<Map<string, number>>
  /** Total de não lidas recebidas por `userId` nos pedidos dele. */
  countAllUnread(userId: string): Promise<number>
  /** Total de não lidas recebidas por `userId` nas conversas sobre produto. */
  countAllUnreadInConversations(userId: string): Promise<number>
}

const where = (thread: Thread) =>
  'orderId' in thread ? { orderId: thread.orderId } : { conversationId: thread.conversationId }

export function createPrismaMessageRepository(prisma: PrismaClient): MessageRepository {
  return {
    async create(thread, senderId, content) {
      return prisma.message.create({ data: { ...where(thread), senderId, content } })
    },

    // Autor, conversa e "não apagada" fazem parte do filtro: uma edição
    // simultânea à exclusão nunca traz o texto de volta.
    async edit(thread, id, senderId, content, at) {
      const rows = await prisma.message.updateManyAndReturn({
        where: { ...where(thread), id, senderId, deletedAt: null },
        data: { content, editedAt: at },
      })
      return rows[0] ?? null
    },

    async remove(thread, id, senderId, at) {
      const rows = await prisma.message.updateManyAndReturn({
        where: { ...where(thread), id, senderId, deletedAt: null },
        data: { content: DELETED_MESSAGE, deletedAt: at },
      })
      return rows[0] ?? null
    },

    async list(thread) {
      const rows = await prisma.message.findMany({
        where: where(thread),
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: CONVERSATION_LIMIT,
      })
      return rows.reverse()
    },

    async markRead(thread, readerId, at) {
      await prisma.message.updateMany({
        where: { ...where(thread), readAt: null, senderId: { not: readerId } },
        data: { readAt: at },
      })
    },

    async countUnread(orderIds, userId) {
      if (orderIds.length === 0) return new Map()
      const groups = await prisma.message.groupBy({
        by: ['orderId'],
        where: { orderId: { in: orderIds }, readAt: null, deletedAt: null, senderId: { not: userId } },
        _count: { _all: true },
      })
      return new Map(groups.flatMap((g) => (g.orderId ? [[g.orderId, g._count._all] as const] : [])))
    },

    async countUnreadInConversations(conversationIds, userId) {
      if (conversationIds.length === 0) return new Map()
      const groups = await prisma.message.groupBy({
        by: ['conversationId'],
        where: { conversationId: { in: conversationIds }, readAt: null, deletedAt: null, senderId: { not: userId } },
        _count: { _all: true },
      })
      return new Map(
        groups.flatMap((g) => (g.conversationId ? [[g.conversationId, g._count._all] as const] : [])),
      )
    },

    async countAllUnread(userId) {
      return prisma.message.count({
        where: {
          readAt: null,
          deletedAt: null,
          senderId: { not: userId },
          order: { OR: [{ buyerId: userId }, { producerId: userId }] },
        },
      })
    },

    async countAllUnreadInConversations(userId) {
      return prisma.message.count({
        where: {
          readAt: null,
          deletedAt: null,
          senderId: { not: userId },
          conversation: { OR: [{ buyerId: userId }, { producerId: userId }] },
        },
      })
    },
  }
}

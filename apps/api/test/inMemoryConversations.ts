import { randomUUID } from 'node:crypto'

import type { ConversationRepository } from '../src/repositories/conversationRepository.js'
import type { ConversationRecord } from '../src/types/conversation.js'
import type { MessageRecord } from '../src/types/message.js'
import type { createInMemoryUserRepository } from './helpers.js'
import { toPage, type ProductRepository } from '../src/repositories/productRepository.js'

interface Deps {
  users: ReturnType<typeof createInMemoryUserRepository>
  products: ProductRepository
  /** Lido só na listagem; vem depois porque as mensagens também dependem das conversas. */
  messages: () => { all(): MessageRecord[] }
}

interface Stored {
  id: string
  productId: string
  buyerId: string
  producerId: string
  createdAt: Date
  updatedAt: Date
}

/** Conversas em memória com a mesma semântica do repositório Prisma. */
export function createInMemoryConversationRepository({
  users,
  products,
  messages,
}: Deps): ConversationRepository & { all(): Stored[] } {
  const rows: Stored[] = []
  let tick = 0
  const now = () => new Date(Date.UTC(2026, 0, 1) + ++tick)

  async function toRecord(row: Stored): Promise<ConversationRecord> {
    const product = await products.findById(row.productId)
    const buyer = users.all().find((u) => u.id === row.buyerId)
    const producer = users.all().find((u) => u.id === row.producerId)
    if (!product || !buyer || !producer) throw new Error('conversa com referência inexistente no teste')
    return {
      ...row,
      productName: product.name,
      productCoverId: product.images[0]?.id ?? null,
      buyerName: buyer.name,
      buyerCity: buyer.city,
      buyerState: buyer.state,
      producerName: producer.name,
      farmName: producer.producerProfile?.farmName ?? null,
    }
  }

  return {
    all: () => [...rows],

    async findOrCreate(productId, buyerId, producerId) {
      let row = rows.find((r) => r.productId === productId && r.buyerId === buyerId)
      if (!row) {
        const at = now()
        row = { id: randomUUID(), productId, buyerId, producerId, createdAt: at, updatedAt: at }
        rows.push(row)
      }
      return toRecord(row)
    },

    async findById(id) {
      const row = rows.find((r) => r.id === id)
      return row ? toRecord(row) : null
    },

    async listForUser(userId, page, pageSize) {
      const all = messages().all()
      const mine = rows
        .filter((r) => (r.buyerId === userId || r.producerId === userId) && all.some((m) => m.conversationId === r.id))
        .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
      const items = await Promise.all(
        mine.slice((page - 1) * pageSize, page * pageSize).map(async (row) => {
          const last = all.filter((m) => m.conversationId === row.id).at(-1)
          return {
            ...(await toRecord(row)),
            lastMessage: last ? { content: last.content, senderId: last.senderId, createdAt: last.createdAt } : null,
          }
        }),
      )
      return toPage(items, mine.length, page, pageSize)
    },

    async touch(id) {
      const row = rows.find((r) => r.id === id)
      if (row) row.updatedAt = now()
    },
  }
}

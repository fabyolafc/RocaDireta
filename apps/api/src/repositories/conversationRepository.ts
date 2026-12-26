import type { PrismaClient } from '@prisma/client'

import type { ConversationRecord, ConversationSummaryRecord } from '../types/conversation.js'
import type { Page } from '../types/product.js'
import { toPage } from './productRepository.js'

export interface ConversationRepository {
  /** A conversa do comprador sobre o produto; cria se ainda não existir. */
  findOrCreate(productId: string, buyerId: string, producerId: string): Promise<ConversationRecord>
  findById(id: string): Promise<ConversationRecord | null>
  /** Conversas em que o usuário é comprador ou produtor, mais recentes primeiro. */
  listForUser(userId: string, page: number, pageSize: number): Promise<Page<ConversationSummaryRecord>>
  /** Marca a conversa como movimentada (sobe na lista). */
  touch(id: string): Promise<void>
}

const select = {
  id: true,
  productId: true,
  buyerId: true,
  producerId: true,
  createdAt: true,
  updatedAt: true,
  product: {
    select: {
      name: true,
      images: { select: { id: true }, orderBy: [{ createdAt: 'asc' as const }, { id: 'asc' as const }], take: 1 },
    },
  },
  buyer: { select: { name: true, city: true, state: true } },
  producer: { select: { name: true, producerProfile: { select: { farmName: true } } } },
}

type Row = {
  id: string
  productId: string
  buyerId: string
  producerId: string
  createdAt: Date
  updatedAt: Date
  product: { name: string; images: { id: string }[] }
  buyer: { name: string; city: string; state: string }
  producer: { name: string; producerProfile: { farmName: string } | null }
}

function toRecord(row: Row): ConversationRecord {
  return {
    id: row.id,
    productId: row.productId,
    buyerId: row.buyerId,
    producerId: row.producerId,
    productName: row.product.name,
    productCoverId: row.product.images[0]?.id ?? null,
    buyerName: row.buyer.name,
    buyerCity: row.buyer.city,
    buyerState: row.buyer.state,
    producerName: row.producer.name,
    farmName: row.producer.producerProfile?.farmName ?? null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }
}

export function createPrismaConversationRepository(prisma: PrismaClient): ConversationRepository {
  return {
    async findOrCreate(productId, buyerId, producerId) {
      // upsert pela chave única: duas aberturas simultâneas não criam duas conversas.
      const row = await prisma.conversation.upsert({
        where: { productId_buyerId: { productId, buyerId } },
        create: { productId, buyerId, producerId },
        update: {},
        select,
      })
      return toRecord(row)
    },

    async findById(id) {
      const row = await prisma.conversation.findUnique({ where: { id }, select })
      return row ? toRecord(row) : null
    },

    async listForUser(userId, page, pageSize) {
      const where = { OR: [{ buyerId: userId }, { producerId: userId }], messages: { some: {} } }
      const [rows, total] = await prisma.$transaction([
        prisma.conversation.findMany({
          where,
          select: {
            ...select,
            messages: {
              select: { content: true, senderId: true, createdAt: true },
              orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
              take: 1,
            },
          },
          orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
        prisma.conversation.count({ where }),
      ])
      const items = rows.map((row) => ({ ...toRecord(row), lastMessage: row.messages[0] ?? null }))
      return toPage(items, total, page, pageSize)
    },

    async touch(id) {
      await prisma.conversation.update({ where: { id }, data: { updatedAt: new Date() } })
    },
  }
}

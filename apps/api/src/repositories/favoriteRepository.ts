import type { PrismaClient } from '@prisma/client'

import type { Page, ProductProducer } from '../types/product.js'
import { producerSelect, toPage, toProducer } from './productRepository.js'

export interface FavoriteRepository {
  /** Salva o produtor. Idempotente: salvar de novo não duplica nem dá erro. */
  add(buyerId: string, producerId: string): Promise<void>
  /** Remove; não faz nada se não estava salvo. */
  remove(buyerId: string, producerId: string): Promise<void>
  isFavorite(buyerId: string, producerId: string): Promise<boolean>
  /** Produtores salvos, dos mais recentes para os mais antigos. */
  list(buyerId: string, page: number, pageSize: number): Promise<Page<ProductProducer>>
}

export function createPrismaFavoriteRepository(prisma: PrismaClient): FavoriteRepository {
  return {
    async add(buyerId, producerId) {
      // skipDuplicates: dois cliques simultâneos não geram erro (índice único).
      await prisma.favorite.createMany({ data: [{ buyerId, producerId }], skipDuplicates: true })
    },

    async remove(buyerId, producerId) {
      await prisma.favorite.deleteMany({ where: { buyerId, producerId } })
    },

    async isFavorite(buyerId, producerId) {
      const row = await prisma.favorite.findUnique({
        where: { buyerId_producerId: { buyerId, producerId } },
        select: { id: true },
      })
      return row !== null
    },

    async list(buyerId, page, pageSize) {
      const where = { buyerId }
      const [rows, total] = await Promise.all([
        prisma.favorite.findMany({
          where,
          select: { producer: { select: producerSelect } },
          orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
        prisma.favorite.count({ where }),
      ])
      return toPage(rows.map((r) => toProducer(r.producer)), total, page, pageSize)
    },
  }
}

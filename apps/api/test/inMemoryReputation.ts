import { randomUUID } from 'node:crypto'

import type { FavoriteRepository } from '../src/repositories/favoriteRepository.js'
import { firstName, type ProductRepository } from '../src/repositories/productRepository.js'
import {
  REVIEW_ALREADY_EXISTS,
  roundAverage,
  type ReviewRecord,
  type ReviewRepository,
} from '../src/repositories/reviewRepository.js'
import type { UserWithPassword } from '../src/types/auth.js'
import type { Page } from '../src/types/product.js'
import { conflict } from '../src/utils/errors.js'

function page<T>(items: T[], p: number, size: number): Page<T> {
  return {
    items: items.slice((p - 1) * size, p * size),
    page: p,
    pageSize: size,
    total: items.length,
    totalPages: Math.ceil(items.length / size),
  }
}

/** Avaliações em memória, com o mesmo índice único (pedido, autor) do banco. */
export function createInMemoryReviewRepository(users: { all(): UserWithPassword[] }): ReviewRepository & {
  all(): ReviewRecord[]
} {
  const reviews: ReviewRecord[] = []
  let tick = 0

  return {
    all: () => reviews,

    async create(data) {
      if (reviews.some((r) => r.orderId === data.orderId && r.reviewerId === data.reviewerId)) {
        throw conflict(REVIEW_ALREADY_EXISTS)
      }
      const reviewer = users.all().find((u) => u.id === data.reviewerId)
      const record: ReviewRecord = {
        ...data,
        id: randomUUID(),
        reviewerFirstName: firstName(reviewer?.name ?? ''),
        createdAt: new Date(Date.UTC(2026, 0, 1) + ++tick),
        editedAt: null,
      }
      reviews.push(record)
      return record
    },

    async update(orderId, reviewerId, { rating, comment }, at) {
      const review = reviews.find((r) => r.orderId === orderId && r.reviewerId === reviewerId)
      if (!review) return false
      Object.assign(review, { rating, comment, editedAt: at })
      return true
    },

    async remove(orderId, reviewerId) {
      const i = reviews.findIndex((r) => r.orderId === orderId && r.reviewerId === reviewerId)
      if (i === -1) return false
      reviews.splice(i, 1)
      return true
    },

    async listForOrder(orderId) {
      return reviews.filter((r) => r.orderId === orderId)
    },

    async summaryFor(userId) {
      const mine = reviews.filter((r) => r.reviewedUserId === userId)
      const average = mine.length ? mine.reduce((sum, r) => sum + r.rating, 0) / mine.length : null
      return { average: roundAverage(average), count: mine.length }
    },

    async listFor(userId, p, size) {
      const mine = reviews
        .filter((r) => r.reviewedUserId === userId)
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      return page(mine, p, size)
    },
  }
}

/** Favoritos em memória: idempotentes, como o createMany com skipDuplicates. */
export function createInMemoryFavoriteRepository(
  products: ProductRepository,
): FavoriteRepository & { removeUser(userId: string): void } {
  // Ordem de inserção = ordem de criação; a lista sai da mais nova para a mais antiga.
  const favorites: { buyerId: string; producerId: string }[] = []
  const index = (buyerId: string, producerId: string) =>
    favorites.findIndex((f) => f.buyerId === buyerId && f.producerId === producerId)

  return {
    removeUser(userId) {
      for (let i = favorites.length - 1; i >= 0; i--) {
        const f = favorites[i]
        if (f && (f.buyerId === userId || f.producerId === userId)) favorites.splice(i, 1)
      }
    },

    async add(buyerId, producerId) {
      if (index(buyerId, producerId) === -1) favorites.push({ buyerId, producerId })
    },

    async remove(buyerId, producerId) {
      const i = index(buyerId, producerId)
      if (i !== -1) favorites.splice(i, 1)
    },

    async isFavorite(buyerId, producerId) {
      return index(buyerId, producerId) !== -1
    },

    async list(buyerId, p, size) {
      const mine = favorites.filter((f) => f.buyerId === buyerId).reverse()
      const producers = await Promise.all(mine.map((f) => products.findProducer(f.producerId)))
      return page(
        producers.filter((x) => x !== null),
        p,
        size,
      )
    },
  }
}

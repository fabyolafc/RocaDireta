import { Prisma, type PrismaClient } from '@prisma/client'

import type { Page } from '../types/product.js'
import type { RatingSummary } from '../types/reputation.js'
import { conflict } from '../utils/errors.js'
import { firstName, toPage } from './productRepository.js'

export interface ReviewRecord {
  id: string
  orderId: string
  reviewerId: string
  reviewedUserId: string
  rating: number
  comment: string | null
  reviewerFirstName: string
  createdAt: Date
  editedAt: Date | null
}

export interface ReviewCreateData {
  orderId: string
  reviewerId: string
  reviewedUserId: string
  rating: number
  comment: string | null
}

export type ReviewChanges = Pick<ReviewCreateData, 'rating' | 'comment'>

export const REVIEW_ALREADY_EXISTS = 'Você já avaliou este pedido.'

export interface ReviewRepository {
  /** Grava a avaliação. Lança 409 se o autor já avaliou o pedido (índice único). */
  create(data: ReviewCreateData): Promise<ReviewRecord>
  /** Altera a avaliação do autor naquele pedido; false se ela não existe. */
  update(orderId: string, reviewerId: string, changes: ReviewChanges, at: Date): Promise<boolean>
  /** Apaga a avaliação do autor naquele pedido; false se ela não existe. */
  remove(orderId: string, reviewerId: string): Promise<boolean>
  listForOrder(orderId: string): Promise<ReviewRecord[]>
  summaryFor(userId: string): Promise<RatingSummary>
  /** Avaliações recebidas, das mais novas para as mais antigas. */
  listFor(userId: string, page: number, pageSize: number): Promise<Page<ReviewRecord>>
}

/** Média arredondada para uma casa (só exibição; não é valor financeiro). */
export function roundAverage(average: number | null): number | null {
  return average === null ? null : Math.round(average * 10) / 10
}

// ---------------------------------------------------------------------------
// Implementação Prisma
// ---------------------------------------------------------------------------

const reviewInclude = { reviewer: { select: { name: true } } } satisfies Prisma.ReviewInclude
type ReviewRow = Prisma.ReviewGetPayload<{ include: typeof reviewInclude }>

function toRecord({ reviewer, ...row }: ReviewRow): ReviewRecord {
  return { ...row, reviewerFirstName: firstName(reviewer.name) }
}

export function createPrismaReviewRepository(prisma: PrismaClient): ReviewRepository {
  return {
    async create(data) {
      try {
        return toRecord(await prisma.review.create({ data, include: reviewInclude }))
      } catch (err) {
        // Dois envios simultâneos: o índice único (orderId, reviewerId) decide.
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
          throw conflict(REVIEW_ALREADY_EXISTS)
        }
        throw err
      }
    },

    // O autor faz parte do filtro: ninguém altera a avaliação de outra pessoa.
    async update(orderId, reviewerId, { rating, comment }, at) {
      const { count } = await prisma.review.updateMany({
        where: { orderId, reviewerId },
        data: { rating, comment, editedAt: at },
      })
      return count > 0
    },

    async remove(orderId, reviewerId) {
      const { count } = await prisma.review.deleteMany({ where: { orderId, reviewerId } })
      return count > 0
    },

    async listForOrder(orderId) {
      const rows = await prisma.review.findMany({ where: { orderId }, include: reviewInclude })
      return rows.map(toRecord)
    },

    async summaryFor(userId) {
      const result = await prisma.review.aggregate({
        where: { reviewedUserId: userId },
        _avg: { rating: true },
        _count: { _all: true },
      })
      return { average: roundAverage(result._avg.rating), count: result._count._all }
    },

    async listFor(userId, page, pageSize) {
      const where = { reviewedUserId: userId }
      const [rows, total] = await Promise.all([
        prisma.review.findMany({
          where,
          include: reviewInclude,
          orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
        prisma.review.count({ where }),
      ])
      return toPage(rows.map(toRecord), total, page, pageSize)
    },
  }
}

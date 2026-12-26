import { Prisma, type PrismaClient } from '@prisma/client'

import { citySpellings } from '../domain/cities.js'
import type { DemandSearchInput } from '../schemas/demand.js'
import type {
  Contact,
  DemandFrequency,
  DemandRecord,
  DemandStatus,
  InterestRecord,
  InterestStatus,
} from '../types/demand.js'
import type { Page, Unit } from '../types/product.js'
import { dbDateToIso, isoDateToDb } from '../utils/date.js'
import { conflict } from '../utils/errors.js'
import { toPage } from './productRepository.js'

export interface DemandWriteData {
  productName: string
  categoryId: string | null
  quantity: string
  unit: Unit
  maxPrice: string | null
  neededUntil: string
  frequency: DemandFrequency
  deliveryCity: string
  deliveryState: string
  notes: string | null
}

export interface InterestWriteData {
  quantityOffered: string
  priceOffered: string
  message: string | null
  productId: string | null
}

export type InterestWithDemand = InterestRecord & { demand: DemandRecord }

export interface DemandRepository {
  create(buyerId: string, data: DemandWriteData): Promise<DemandRecord>
  findById(id: string): Promise<DemandRecord | null>
  /** Edita campos só se a demanda ainda estiver OPEN. Retorna null se não estiver. */
  updateIfOpen(id: string, data: Partial<DemandWriteData>): Promise<DemandRecord | null>
  /**
   * Encerra (CLOSED) ou cancela (CANCELLED) uma demanda OPEN e recusa as ofertas
   * pendentes, numa transação. Retorna false se a demanda já não estava aberta.
   */
  closeIfOpen(id: string, status: Exclude<DemandStatus, 'OPEN'>): Promise<boolean>
  /** Demandas abertas e dentro do prazo (`neededUntil >= today`). */
  searchOpen(filters: DemandSearchInput, today: string): Promise<Page<DemandRecord>>
  listByBuyer(buyerId: string, page: number, pageSize: number): Promise<Page<DemandRecord>>

  findInterest(id: string): Promise<InterestRecord | null>
  findInterestFor(demandId: string, producerId: string): Promise<InterestRecord | null>
  /** Lança AppError 409 se o produtor já tiver oferta nesta demanda. */
  createInterest(demandId: string, producerId: string, data: InterestWriteData): Promise<InterestRecord>
  /** Reenvia uma oferta WITHDRAWN como PENDING. Retorna null se o status mudou. */
  resubmitIfWithdrawn(id: string, data: InterestWriteData): Promise<InterestRecord | null>
  /** Edita valores só se a oferta ainda estiver PENDING. Retorna null se não estiver. */
  updateIfPending(id: string, data: Partial<Omit<InterestWriteData, 'productId'>>): Promise<InterestRecord | null>
  /** Muda o status só se ele ainda for `from`. Retorna false se já mudou. */
  transitionInterest(id: string, from: InterestStatus, to: InterestStatus): Promise<boolean>
  listInterestsForDemand(demandId: string): Promise<InterestRecord[]>
  listInterestsByProducer(producerId: string, page: number, pageSize: number): Promise<Page<InterestWithDemand>>

  /**
   * Aceita a oferta de forma atômica: oferta PENDING → ACCEPTED, demanda
   * OPEN → CLOSED e demais ofertas pendentes → REJECTED. Retorna false (sem
   * alterar nada) se a demanda já não estiver aberta ou a oferta não estiver
   * pendente — por exemplo, quando dois aceites chegam ao mesmo tempo —, ou se
   * a oferta foi editada depois de `expectedUpdatedAt` (o comprador viu outros valores).
   */
  acceptInterest(interestId: string, demandId: string, expectedUpdatedAt?: Date): Promise<boolean>

  findContact(userId: string): Promise<Contact | null>
}

// ---------------------------------------------------------------------------
// Regras da listagem pública de demandas (função pura, testada sem banco).
// ---------------------------------------------------------------------------

export function buildOpenDemandsWhere(filters: DemandSearchInput, today: string): Prisma.DemandWhereInput {
  const where: Prisma.DemandWhereInput = {
    status: 'OPEN',
    neededUntil: { gte: isoDateToDb(today) },
  }
  if (filters.q) where.productName = { contains: filters.q, mode: 'insensitive' }
  if (filters.categoryId) where.categoryId = filters.categoryId
  if (filters.state) where.deliveryState = filters.state
  if (filters.city) {
    where.deliveryCity = { in: citySpellings(filters.city, filters.state), mode: 'insensitive' }
  }
  return where
}

// ---------------------------------------------------------------------------
// Implementação Prisma
// ---------------------------------------------------------------------------

/** Ofertas que contam como "recebidas" (retiradas não contam). */
const COUNTED_INTEREST: Prisma.DemandInterestWhereInput = { status: { in: ['PENDING', 'ACCEPTED', 'REJECTED'] } }

const demandInclude = {
  category: { select: { id: true, name: true, slug: true } },
  _count: { select: { interests: { where: COUNTED_INTEREST } } },
} satisfies Prisma.DemandInclude

type DemandRow = Prisma.DemandGetPayload<{ include: typeof demandInclude }>

function toDemand(row: DemandRow): DemandRecord {
  return {
    id: row.id,
    buyerId: row.buyerId,
    productName: row.productName,
    category: row.category,
    quantity: row.quantity.toString(),
    unit: row.unit,
    maxPrice: row.maxPrice ? row.maxPrice.toFixed(2) : null,
    neededUntil: dbDateToIso(row.neededUntil),
    frequency: row.frequency,
    deliveryCity: row.deliveryCity,
    deliveryState: row.deliveryState,
    notes: row.notes,
    status: row.status,
    offerCount: row._count.interests,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }
}

const interestInclude = {
  product: { select: { id: true, name: true } },
  producer: {
    select: { id: true, city: true, state: true, producerProfile: { select: { farmName: true } } },
  },
} satisfies Prisma.DemandInterestInclude

type InterestRow = Prisma.DemandInterestGetPayload<{ include: typeof interestInclude }>

function toInterest(row: InterestRow): InterestRecord {
  return {
    id: row.id,
    demandId: row.demandId,
    producerId: row.producerId,
    quantityOffered: row.quantityOffered.toString(),
    priceOffered: row.priceOffered.toFixed(2),
    message: row.message,
    status: row.status,
    product: row.product,
    producer: {
      id: row.producer.id,
      farmName: row.producer.producerProfile?.farmName ?? null,
      city: row.producer.city,
      state: row.producer.state,
    },
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }
}

function demandDbData(data: Partial<DemandWriteData>) {
  const { neededUntil, ...rest } = data
  return { ...rest, ...(neededUntil ? { neededUntil: isoDateToDb(neededUntil) } : {}) }
}

/** Usado para desfazer a transação de aceite quando a condição não vale mais. */
class AcceptConflict extends Error {}

export function createPrismaDemandRepository(prisma: PrismaClient): DemandRepository {
  return {
    async create(buyerId, data) {
      const row = await prisma.demand.create({
        data: {
          buyerId,
          productName: data.productName,
          categoryId: data.categoryId,
          quantity: data.quantity,
          unit: data.unit,
          maxPrice: data.maxPrice,
          neededUntil: isoDateToDb(data.neededUntil),
          frequency: data.frequency,
          deliveryCity: data.deliveryCity,
          deliveryState: data.deliveryState,
          notes: data.notes,
        },
        include: demandInclude,
      })
      return toDemand(row)
    },

    async findById(id) {
      const row = await prisma.demand.findUnique({ where: { id }, include: demandInclude })
      return row ? toDemand(row) : null
    },

    async updateIfOpen(id, data) {
      const { count } = await prisma.demand.updateMany({
        where: { id, status: 'OPEN' },
        data: demandDbData(data),
      })
      return count === 1 ? this.findById(id) : null
    },

    async closeIfOpen(id, status) {
      return prisma.$transaction(async (tx) => {
        const { count } = await tx.demand.updateMany({
          where: { id, status: 'OPEN' },
          data: { status },
        })
        if (count !== 1) return false
        await tx.demandInterest.updateMany({
          where: { demandId: id, status: 'PENDING' },
          data: { status: 'REJECTED' },
        })
        return true
      })
    },

    async searchOpen(filters, today) {
      const where = buildOpenDemandsWhere(filters, today)
      const [rows, total] = await prisma.$transaction([
        prisma.demand.findMany({
          where,
          include: demandInclude,
          // Mais urgentes primeiro; id como desempate para paginação estável.
          orderBy: [{ neededUntil: 'asc' }, { createdAt: 'desc' }, { id: 'asc' }],
          skip: (filters.page - 1) * filters.pageSize,
          take: filters.pageSize,
        }),
        prisma.demand.count({ where }),
      ])
      return toPage(rows.map(toDemand), total, filters.page, filters.pageSize)
    },

    async listByBuyer(buyerId, page, pageSize) {
      const where = { buyerId }
      const [rows, total] = await prisma.$transaction([
        prisma.demand.findMany({
          where,
          include: demandInclude,
          orderBy: [{ status: 'asc' }, { createdAt: 'desc' }, { id: 'asc' }],
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
        prisma.demand.count({ where }),
      ])
      return toPage(rows.map(toDemand), total, page, pageSize)
    },

    async findInterest(id) {
      const row = await prisma.demandInterest.findUnique({ where: { id }, include: interestInclude })
      return row ? toInterest(row) : null
    },

    async findInterestFor(demandId, producerId) {
      const row = await prisma.demandInterest.findUnique({
        where: { demandId_producerId: { demandId, producerId } },
        include: interestInclude,
      })
      return row ? toInterest(row) : null
    },

    async createInterest(demandId, producerId, data) {
      try {
        const row = await prisma.demandInterest.create({
          data: { demandId, producerId, ...data },
          include: interestInclude,
        })
        return toInterest(row)
      } catch (err) {
        // Duas ofertas simultâneas do mesmo produtor: o índice único decide.
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
          throw conflict('Você já enviou uma oferta para esta demanda.')
        }
        throw err
      }
    },

    async resubmitIfWithdrawn(id, data) {
      const { count } = await prisma.demandInterest.updateMany({
        where: { id, status: 'WITHDRAWN' },
        data: { ...data, status: 'PENDING' },
      })
      return count === 1 ? this.findInterest(id) : null
    },

    async updateIfPending(id, data) {
      const { count } = await prisma.demandInterest.updateMany({
        where: { id, status: 'PENDING' },
        data,
      })
      return count === 1 ? this.findInterest(id) : null
    },

    async transitionInterest(id, from, to) {
      const { count } = await prisma.demandInterest.updateMany({
        where: { id, status: from },
        data: { status: to },
      })
      return count === 1
    },

    async listInterestsForDemand(demandId) {
      const rows = await prisma.demandInterest.findMany({
        where: { demandId, status: { not: 'WITHDRAWN' } },
        include: interestInclude,
        orderBy: [{ priceOffered: 'asc' }, { createdAt: 'asc' }],
      })
      return rows.map(toInterest)
    },

    async listInterestsByProducer(producerId, page, pageSize) {
      const where = { producerId }
      const [rows, total] = await prisma.$transaction([
        prisma.demandInterest.findMany({
          where,
          include: { ...interestInclude, demand: { include: demandInclude } },
          orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
        prisma.demandInterest.count({ where }),
      ])
      const items = rows.map((row) => ({ ...toInterest(row), demand: toDemand(row.demand) }))
      return toPage(items, total, page, pageSize)
    },

    async acceptInterest(interestId, demandId, expectedUpdatedAt) {
      try {
        await prisma.$transaction(async (tx) => {
          // Updates condicionais: só um aceite concorrente consegue fechar a demanda.
          const closed = await tx.demand.updateMany({
            where: { id: demandId, status: 'OPEN' },
            data: { status: 'CLOSED' },
          })
          if (closed.count !== 1) throw new AcceptConflict()

          const accepted = await tx.demandInterest.updateMany({
            where: {
              id: interestId,
              demandId,
              status: 'PENDING',
              ...(expectedUpdatedAt ? { updatedAt: expectedUpdatedAt } : {}),
            },
            data: { status: 'ACCEPTED' },
          })
          if (accepted.count !== 1) throw new AcceptConflict()

          await tx.demandInterest.updateMany({
            where: { demandId, status: 'PENDING', id: { not: interestId } },
            data: { status: 'REJECTED' },
          })
        })
        return true
      } catch (err) {
        if (err instanceof AcceptConflict) return false
        throw err
      }
    },

    async findContact(userId) {
      // Conta excluída não tem contato (o e-mail guardado é um marcador inválido).
      return prisma.user.findFirst({
        where: { id: userId, deletedAt: null },
        select: { name: true, email: true, phone: true },
      })
    },
  }
}

import { Prisma, type PrismaClient } from '@prisma/client'

import type { OrderListInput } from '../schemas/order.js'
import type { DeliveryMethod, OrderParty, OrderRecord, OrderStatus } from '../types/order.js'
import type { Page, Unit } from '../types/product.js'
import { conflict } from '../utils/errors.js'
import { toPage } from './productRepository.js'

export interface OrderCreateData {
  buyerId: string
  producerId: string
  productId: string | null
  interestId: string | null
  productName: string
  unit: Unit
  quantity: string
  unitPrice: string
  totalPrice: string
  deliveryMethod: DeliveryMethod
  notes: string | null
  /** PENDING (catálogo) ou ACCEPTED (oferta já aceita). */
  status: Extract<OrderStatus, 'PENDING' | 'ACCEPTED'>
}

export interface OrderEventRecord {
  status: OrderStatus
  actorId: string
  note: string | null
  notReceived: boolean
  createdAt: Date
}

/** Efeito da transição no estoque do produto de origem. */
export type StockEffect = 'reserve' | 'release' | 'none'

export type TransitionResult = 'OK' | 'STATUS_CHANGED' | 'NO_STOCK'

export interface OrderRepository {
  /** Cria o pedido e o primeiro evento. Lança 409 se a oferta já gerou pedido. */
  create(data: OrderCreateData): Promise<OrderRecord>
  findById(id: string): Promise<OrderRecord | null>
  listForUser(userId: string, role: 'BUYER' | 'PRODUCER', filters: OrderListInput): Promise<Page<OrderRecord>>
  listEvents(orderId: string): Promise<OrderEventRecord[]>
  /**
   * Muda o status só se ele ainda for `from`, aplica o efeito no estoque e
   * registra o evento, tudo numa transação. 'reserve' baixa a quantidade só se
   * houver estoque (senão NO_STOCK, sem alterar nada); 'release' devolve a
   * quantidade se ela tinha sido baixada.
   */
  transition(params: {
    id: string
    from: OrderStatus
    to: OrderStatus
    actorId: string
    note: string | null
    stock: StockEffect
    /** Instante da mudança; ao ficar pronto, começa o prazo do comprador. */
    at: Date
    /** Só muda se o comprador não tiver avisado que não recebeu. */
    unlessNotReceived?: boolean
  }): Promise<TransitionResult>
  /** Registra "não recebi" num pedido pronto; false se mudou de status ou já havia aviso. */
  reportNotReceived(params: { id: string; actorId: string; note: string | null; at: Date }): Promise<boolean>
}

// ---------------------------------------------------------------------------
// Implementação Prisma
// ---------------------------------------------------------------------------

const partySelect = {
  id: true,
  name: true,
  city: true,
  state: true,
  producerProfile: { select: { farmName: true } },
} satisfies Prisma.UserSelect

const orderInclude = {
  buyer: { select: partySelect },
  producer: { select: partySelect },
  interest: { select: { demandId: true } },
} satisfies Prisma.OrderInclude

type OrderRow = Prisma.OrderGetPayload<{ include: typeof orderInclude }>
type PartyRow = OrderRow['buyer']

function toParty(row: PartyRow): OrderParty {
  return {
    id: row.id,
    name: row.name,
    farmName: row.producerProfile?.farmName ?? null,
    city: row.city,
    state: row.state,
  }
}

function toOrder(row: OrderRow): OrderRecord {
  return {
    id: row.id,
    buyerId: row.buyerId,
    producerId: row.producerId,
    productId: row.productId,
    interestId: row.interestId,
    demandId: row.interest?.demandId ?? null,
    productName: row.productName,
    unit: row.unit,
    quantity: row.quantity.toString(),
    unitPrice: row.unitPrice.toFixed(2),
    totalPrice: row.totalPrice.toFixed(2),
    deliveryMethod: row.deliveryMethod,
    notes: row.notes,
    stockReserved: row.stockReserved,
    status: row.status,
    readyAt: row.readyAt,
    notReceivedAt: row.notReceivedAt,
    buyer: toParty(row.buyer),
    producer: toParty(row.producer),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }
}

/** Desfaz a transação quando a condição deixou de valer. */
class TransitionAbort extends Error {
  constructor(readonly result: Exclude<TransitionResult, 'OK'>) {
    super(result)
  }
}

export function createPrismaOrderRepository(prisma: PrismaClient): OrderRepository {
  return {
    async create(data) {
      const { status, ...fields } = data
      try {
        const row = await prisma.order.create({
          data: {
            ...fields,
            status,
            events: { create: { status, actorId: data.buyerId } },
          },
          include: orderInclude,
        })
        return toOrder(row)
      } catch (err) {
        // Dois cliques simultâneos em "criar pedido": o índice único decide.
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
          throw conflict('Esta oferta já virou um pedido.')
        }
        throw err
      }
    },

    async findById(id) {
      const row = await prisma.order.findUnique({ where: { id }, include: orderInclude })
      return row ? toOrder(row) : null
    },

    async listForUser(userId, role, filters) {
      const where: Prisma.OrderWhereInput = {
        ...(role === 'BUYER' ? { buyerId: userId } : { producerId: userId }),
        ...(filters.status ? { status: filters.status } : {}),
        ...(filters.interestId ? { interestId: filters.interestId } : {}),
      }
      const [rows, total] = await prisma.$transaction([
        prisma.order.findMany({
          where,
          include: orderInclude,
          orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
          skip: (filters.page - 1) * filters.pageSize,
          take: filters.pageSize,
        }),
        prisma.order.count({ where }),
      ])
      return toPage(rows.map(toOrder), total, filters.page, filters.pageSize)
    },

    async listEvents(orderId) {
      return prisma.orderEvent.findMany({
        where: { orderId },
        select: { status: true, actorId: true, note: true, notReceived: true, createdAt: true },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      })
    },

    async transition({ id, from, to, actorId, note, stock, at, unlessNotReceived }) {
      try {
        await prisma.$transaction(async (tx) => {
          const order = await tx.order.findUnique({
            where: { id },
            select: { productId: true, quantity: true, stockReserved: true },
          })
          if (!order) throw new TransitionAbort('STATUS_CHANGED')

          const reserve = stock === 'reserve' && order.productId !== null
          const release = stock === 'release' && order.stockReserved && order.productId !== null

          // Update condicional: só uma de duas mudanças concorrentes passa.
          const changed = await tx.order.updateMany({
            where: { id, status: from, ...(unlessNotReceived ? { notReceivedAt: null } : {}) },
            data: {
              status: to,
              ...(to === 'READY' ? { readyAt: at } : {}),
              ...(reserve ? { stockReserved: true } : {}),
              ...(release ? { stockReserved: false } : {}),
            },
          })
          if (changed.count !== 1) throw new TransitionAbort('STATUS_CHANGED')

          if (reserve && order.productId) {
            // Baixa só se houver estoque: nunca vende além do disponível.
            const taken = await tx.product.updateMany({
              where: { id: order.productId, quantity: { gte: order.quantity } },
              data: { quantity: { decrement: order.quantity } },
            })
            if (taken.count !== 1) throw new TransitionAbort('NO_STOCK')
          }
          if (release && order.productId) {
            await tx.product.update({
              where: { id: order.productId },
              data: { quantity: { increment: order.quantity } },
            })
          }

          await tx.orderEvent.create({ data: { orderId: id, status: to, actorId, note } })
        })
        return 'OK'
      } catch (err) {
        if (err instanceof TransitionAbort) return err.result
        throw err
      }
    },

    async reportNotReceived({ id, actorId, note, at }) {
      return prisma.$transaction(async (tx) => {
        const { count } = await tx.order.updateMany({
          where: { id, status: 'READY', notReceivedAt: null },
          data: { notReceivedAt: at },
        })
        if (count !== 1) return false
        await tx.orderEvent.create({ data: { orderId: id, status: 'READY', actorId, note, notReceived: true } })
        return true
      })
    },
  }
}

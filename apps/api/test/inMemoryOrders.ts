import { randomUUID } from 'node:crypto'

import type { DemandRepository } from '../src/repositories/demandRepository.js'
import type { OrderEventRecord, OrderRepository } from '../src/repositories/orderRepository.js'
import type { ProductRepository } from '../src/repositories/productRepository.js'
import type { UserWithPassword } from '../src/types/auth.js'
import type { OrderParty, OrderRecord } from '../src/types/order.js'
import type { Product } from '../src/types/product.js'
import { conflict } from '../src/utils/errors.js'

interface Deps {
  users: { all(): UserWithPassword[] }
  products: ProductRepository & { all(): Product[] }
  demands: DemandRepository
}

/** Estoque com 3 casas em inteiro, para somar/subtrair sem ponto flutuante. */
const toMilli = (v: string) => {
  const [i = '0', f = ''] = v.split('.')
  return BigInt(i + f.padEnd(3, '0').slice(0, 3))
}
const fromMilli = (m: bigint) => {
  const s = m.toString().padStart(4, '0')
  return `${s.slice(0, -3)}.${s.slice(-3)}`.replace(/\.?0+$/, '') || '0'
}

type StoredOrder = Omit<OrderRecord, 'buyer' | 'producer' | 'demandId'>

/**
 * Pedidos em memória com a mesma semântica do repositório Prisma: transição
 * condicional ao status atual e baixa de estoque só se houver quantidade.
 */
export function createInMemoryOrderRepository({ users, products, demands }: Deps): OrderRepository & {
  all(): StoredOrder[]
} {
  const orders = new Map<string, StoredOrder>()
  const events = new Map<string, (OrderEventRecord & { seq: number })[]>()
  let tick = 0
  const now = () => new Date(Date.UTC(2026, 0, 1) + ++tick)

  function party(id: string): OrderParty {
    const u = users.all().find((x) => x.id === id)
    return {
      id,
      name: u?.name ?? '',
      farmName: u?.producerProfile?.farmName ?? null,
      city: u?.city ?? '',
      state: u?.state ?? '',
    }
  }

  async function out(o: StoredOrder): Promise<OrderRecord> {
    const interest = o.interestId ? await demands.findInterest(o.interestId) : null
    return {
      ...o,
      demandId: interest?.demandId ?? null,
      unitPrice: Number(o.unitPrice).toFixed(2),
      buyer: party(o.buyerId),
      producer: party(o.producerId),
    }
  }

  function addEvent(orderId: string, e: OrderEventRecord) {
    const list = events.get(orderId) ?? []
    list.push({ ...e, seq: ++tick })
    events.set(orderId, list)
  }

  return {
    all: () => [...orders.values()],

    async create(data) {
      if (data.interestId && [...orders.values()].some((o) => o.interestId === data.interestId)) {
        throw conflict('Esta oferta já virou um pedido.')
      }
      const at = now()
      const order: StoredOrder = { ...data, id: randomUUID(), stockReserved: false, readyAt: null, notReceivedAt: null, createdAt: at, updatedAt: at }
      orders.set(order.id, order)
      addEvent(order.id, { status: data.status, actorId: data.buyerId, note: null, notReceived: false, createdAt: at })
      return out(order)
    },

    async findById(id) {
      const o = orders.get(id)
      return o ? out(o) : null
    },

    async listForUser(userId, role, filters) {
      const items = [...orders.values()]
        .filter((o) => (role === 'BUYER' ? o.buyerId : o.producerId) === userId)
        .filter((o) => !filters.status || o.status === filters.status)
        .filter((o) => !filters.interestId || o.interestId === filters.interestId)
        .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
      const slice = items.slice((filters.page - 1) * filters.pageSize, filters.page * filters.pageSize)
      return {
        items: await Promise.all(slice.map(out)),
        page: filters.page,
        pageSize: filters.pageSize,
        total: items.length,
        totalPages: Math.ceil(items.length / filters.pageSize),
      }
    },

    async listEvents(orderId) {
      return (events.get(orderId) ?? []).map(({ seq: _s, ...e }) => e)
    },

    async transition({ id, from, to, actorId, note, stock, at: changedAt, unlessNotReceived }) {
      const o = orders.get(id)
      if (!o || o.status !== from || (unlessNotReceived && o.notReceivedAt)) return 'STATUS_CHANGED'
      const product = o.productId ? await products.findById(o.productId) : null

      let stockReserved = o.stockReserved
      if (stock === 'reserve' && product) {
        const available = toMilli(product.quantity)
        const wanted = toMilli(o.quantity)
        if (available < wanted) return 'NO_STOCK'
        await products.update(product.id, { quantity: fromMilli(available - wanted) })
        stockReserved = true
      }
      if (stock === 'release' && product && o.stockReserved) {
        await products.update(product.id, { quantity: fromMilli(toMilli(product.quantity) + toMilli(o.quantity)) })
        stockReserved = false
      }

      const at = now()
      orders.set(id, {
        ...o,
        status: to,
        stockReserved,
        readyAt: to === 'READY' ? changedAt : o.readyAt,
        updatedAt: at,
      })
      addEvent(id, { status: to, actorId, note, notReceived: false, createdAt: at })
      return 'OK'
    },

    async reportNotReceived({ id, actorId, note, at }) {
      const o = orders.get(id)
      if (!o || o.status !== 'READY' || o.notReceivedAt) return false
      orders.set(id, { ...o, notReceivedAt: at, updatedAt: now() })
      addEvent(id, { status: 'READY', actorId, note, notReceived: true, createdAt: now() })
      return true
    },
  }
}

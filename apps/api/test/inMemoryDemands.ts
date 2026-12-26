import { randomUUID } from 'node:crypto'

import { cityKey } from '../src/domain/cities.js'
import type {
  DemandRepository,
  DemandWriteData,
  InterestWriteData,
} from '../src/repositories/demandRepository.js'
import type { DemandRecord, InterestRecord } from '../src/types/demand.js'
import type { Product } from '../src/types/product.js'
import type { UserWithPassword } from '../src/types/auth.js'
import { conflict } from '../src/utils/errors.js'

interface Deps {
  users: { all(): (UserWithPassword & { deletedAt?: Date })[] }
  products: { all(): Product[] }
  categories: { id: string; name: string; slug: string }[]
}

/**
 * Repositório de demandas em memória com a mesma semântica condicional do
 * Prisma (updates só valem se o status ainda for o esperado). As regras da
 * query de listagem são testadas à parte em buildOpenDemandsWhere.
 */
export function createInMemoryDemandRepository({ users, products, categories }: Deps) {
  const demands = new Map<string, Omit<DemandRecord, 'offerCount'>>()
  const interests = new Map<string, Omit<InterestRecord, 'product' | 'producer'> & { productId: string | null }>()
  let tick = 0
  // Relógio monotônico: garante updatedAt diferente a cada escrita no teste.
  const now = () => new Date(Date.UTC(2026, 0, 1) + ++tick)

  const counted = (demandId: string) =>
    [...interests.values()].filter((i) => i.demandId === demandId && i.status !== 'WITHDRAWN').length

  function demandOut(id: string): DemandRecord | null {
    const d = demands.get(id)
    // Mesmo formato do repositório Prisma: dinheiro com 2 casas.
    return d
      ? { ...d, maxPrice: d.maxPrice === null ? null : Number(d.maxPrice).toFixed(2), offerCount: counted(id) }
      : null
  }

  function interestOut(id: string): InterestRecord | null {
    const i = interests.get(id)
    if (!i) return null
    const producer = users.all().find((u) => u.id === i.producerId)
    const product = i.productId ? products.all().find((p) => p.id === i.productId) : undefined
    const { productId: _p, ...rest } = i
    return {
      ...rest,
      priceOffered: Number(i.priceOffered).toFixed(2),
      product: product ? { id: product.id, name: product.name } : null,
      producer: {
        id: i.producerId,
        farmName: producer?.producerProfile?.farmName ?? null,
        city: producer?.city ?? '',
        state: producer?.state ?? '',
      },
    }
  }

  function page<T>(items: T[], p: number, size: number) {
    return {
      items: items.slice((p - 1) * size, p * size),
      page: p,
      pageSize: size,
      total: items.length,
      totalPages: Math.ceil(items.length / size),
    }
  }

  function category(id: string | null) {
    const c = id ? categories.find((x) => x.id === id) : undefined
    return c ? { id: c.id, name: c.name, slug: c.slug } : null
  }

  function writeDemand(id: string, data: Partial<DemandWriteData>) {
    const current = demands.get(id)
    if (!current) return
    const { categoryId, ...rest } = data
    demands.set(id, {
      ...current,
      ...rest,
      ...(categoryId !== undefined ? { category: category(categoryId) } : {}),
      updatedAt: now(),
    })
  }

  const repo: DemandRepository & { all(): DemandRecord[]; interestsRaw(): InterestRecord[] } = {
    all: () => [...demands.keys()].map((id) => demandOut(id)).filter((d): d is DemandRecord => d !== null),
    interestsRaw: () =>
      [...interests.keys()].map((id) => interestOut(id)).filter((i): i is InterestRecord => i !== null),

    async create(buyerId, data) {
      const id = randomUUID()
      const { categoryId, ...rest } = data
      const at = now()
      demands.set(id, {
        id,
        buyerId,
        ...rest,
        category: category(categoryId),
        status: 'OPEN',
        createdAt: at,
        updatedAt: at,
      })
      return demandOut(id) as DemandRecord
    },

    async findById(id) {
      return demandOut(id)
    },

    async updateIfOpen(id, data) {
      if (demands.get(id)?.status !== 'OPEN') return null
      writeDemand(id, data)
      return demandOut(id)
    },

    async closeIfOpen(id, status) {
      const d = demands.get(id)
      if (d?.status !== 'OPEN') return false
      demands.set(id, { ...d, status, updatedAt: now() })
      for (const i of interests.values()) {
        if (i.demandId === id && i.status === 'PENDING') i.status = 'REJECTED'
      }
      return true
    },

    async searchOpen(filters, today) {
      const q = filters.q?.toLowerCase()
      const items = repo
        .all()
        .filter(
          (d) =>
            d.status === 'OPEN' &&
            d.neededUntil >= today &&
            (!q || d.productName.toLowerCase().includes(q)) &&
            (!filters.state || d.deliveryState === filters.state) &&
            (!filters.city || cityKey(d.deliveryCity) === cityKey(filters.city)),
        )
        // Mesma ordem do Prisma: prazo mais próximo e, no empate, a mais nova.
        .reverse()
        .sort((a, b) => a.neededUntil.localeCompare(b.neededUntil))
      return page(items, filters.page, filters.pageSize)
    },

    async listByBuyer(buyerId, p, size) {
      // Mesma ordem do Prisma: abertas primeiro e, em cada estado, as mais novas.
      const order = ['OPEN', 'CLOSED', 'CANCELLED']
      const mine = repo
        .all()
        .filter((d) => d.buyerId === buyerId)
        .reverse()
        .sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status))
      return page(mine, p, size)
    },

    async findInterest(id) {
      return interestOut(id)
    },

    async findInterestFor(demandId, producerId) {
      const found = [...interests.values()].find(
        (i) => i.demandId === demandId && i.producerId === producerId,
      )
      return found ? interestOut(found.id) : null
    },

    async createInterest(demandId, producerId, data: InterestWriteData) {
      if ([...interests.values()].some((i) => i.demandId === demandId && i.producerId === producerId)) {
        throw conflict('Você já enviou uma oferta para esta demanda.')
      }
      const id = randomUUID()
      const at = now()
      interests.set(id, { id, demandId, producerId, ...data, status: 'PENDING', createdAt: at, updatedAt: at })
      return interestOut(id) as InterestRecord
    },

    async resubmitIfWithdrawn(id, data) {
      const i = interests.get(id)
      if (i?.status !== 'WITHDRAWN') return null
      interests.set(id, { ...i, ...data, status: 'PENDING', updatedAt: now() })
      return interestOut(id)
    },

    async updateIfPending(id, data) {
      const i = interests.get(id)
      if (i?.status !== 'PENDING') return null
      interests.set(id, { ...i, ...data, updatedAt: now() })
      return interestOut(id)
    },

    async transitionInterest(id, from, to) {
      const i = interests.get(id)
      if (i?.status !== from) return false
      interests.set(id, { ...i, status: to, updatedAt: now() })
      return true
    },

    async listInterestsForDemand(demandId) {
      return [...interests.values()]
        .filter((i) => i.demandId === demandId && i.status !== 'WITHDRAWN')
        .map((i) => interestOut(i.id) as InterestRecord)
    },

    async listInterestsByProducer(producerId, p, size) {
      const items = [...interests.values()]
        .filter((i) => i.producerId === producerId)
        .map((i) => ({ ...(interestOut(i.id) as InterestRecord), demand: demandOut(i.demandId) as DemandRecord }))
      return page(items, p, size)
    },

    async acceptInterest(interestId, demandId, expectedUpdatedAt) {
      const d = demands.get(demandId)
      const i = interests.get(interestId)
      if (d?.status !== 'OPEN' || i?.status !== 'PENDING' || i.demandId !== demandId) return false
      if (expectedUpdatedAt && i.updatedAt.getTime() !== expectedUpdatedAt.getTime()) return false
      demands.set(demandId, { ...d, status: 'CLOSED', updatedAt: now() })
      for (const other of interests.values()) {
        if (other.demandId === demandId && other.status === 'PENDING') {
          other.status = other.id === interestId ? 'ACCEPTED' : 'REJECTED'
        }
      }
      return true
    },

    async findContact(userId) {
      const u = users.all().find((x) => x.id === userId && !x.deletedAt)
      return u ? { name: u.name, email: u.email, phone: u.phone } : null
    },
  }

  return repo
}

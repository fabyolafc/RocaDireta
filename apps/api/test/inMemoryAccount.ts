import type { AccountRepository } from '../src/repositories/accountRepository.js'
import { DELETED_CITY, deletedEmail, unusablePasswordHash } from '../src/repositories/accountRepository.js'
import type { DemandRepository } from '../src/repositories/demandRepository.js'
import type { ProductRepository } from '../src/repositories/productRepository.js'
import { DELETED_NAME, OPEN_ORDER_STATUSES, type AccountExport } from '../src/types/account.js'
import type { DemandRecord, InterestRecord } from '../src/types/demand.js'
import type { Product } from '../src/types/product.js'
import type { StoredUser } from './helpers.js'

interface Deps {
  users: { all(): StoredUser[]; markDeleted(id: string, data: Omit<StoredUser, 'id' | 'role' | 'state' | 'createdAt'>): void }
  products: ProductRepository & { all(): Product[] }
  demands: DemandRepository & { all(): DemandRecord[]; interestsRaw(): InterestRecord[] }
  orders: { all(): { id: string; buyerId: string; producerId: string; status: string }[] }
  favorites: { removeUser(userId: string): void }
}

const isOpen = (status: string) => (OPEN_ORDER_STATUSES as readonly string[]).includes(status)

/**
 * Mesmo contrato do repositório Prisma, sobre os repositórios em memória.
 * Mensagens e comentários de avaliação (que o Prisma limpa) não são simulados aqui.
 */
export function createInMemoryAccountRepository({ users, products, demands, orders, favorites }: Deps): AccountRepository {
  return {
    async countOpenOrders(userId) {
      return orders.all().filter((o) => (o.buyerId === userId || o.producerId === userId) && isOpen(o.status)).length
    },

    async anonymize(userId, at) {
      for (const p of products.all().filter((x) => x.producer.id === userId)) {
        for (const image of p.images) await products.removeImage(p.id, image.id)
        await products.update(p.id, { status: 'INACTIVE', description: null, inspectionRegistry: null })
      }
      for (const d of demands.all().filter((x) => x.buyerId === userId)) await demands.closeIfOpen(d.id, 'CANCELLED')
      for (const i of demands.interestsRaw().filter((x) => x.producerId === userId && x.status === 'PENDING')) {
        await demands.transitionInterest(i.id, 'PENDING', 'WITHDRAWN')
      }
      favorites.removeUser(userId)
      users.markDeleted(userId, {
        name: DELETED_NAME,
        email: deletedEmail(userId),
        phone: null,
        passwordHash: unusablePasswordHash(),
        city: DELETED_CITY,
        producerProfile: null,
        avatarId: null,
        termsVersion: undefined,
        termsAcceptedAt: undefined,
        deletedAt: at,
      })
    },

    async exportData(userId, at): Promise<AccountExport | null> {
      const user = users.all().find((u) => u.id === userId && !u.deletedAt)
      if (!user) return null
      return {
        exportedAt: at.toISOString(),
        account: {
          id: user.id,
          name: user.name,
          email: user.email,
          phone: user.phone,
          role: user.role,
          city: user.city,
          state: user.state,
          createdAt: user.createdAt.toISOString(),
          termsVersion: user.termsVersion ?? null,
          termsAcceptedAt: user.termsAcceptedAt ? user.termsAcceptedAt.toISOString() : null,
        },
        producerProfile: user.producerProfile
          ? {
              farmName: user.producerProfile.farmName,
              description: user.producerProfile.description,
              productionType: user.producerProfile.productionType,
              slogan: user.producerProfile.slogan,
            }
          : null,
        products: products
          .all()
          .filter((p) => p.producer.id === userId)
          .map((p) => ({
            id: p.id,
            name: p.name,
            description: p.description,
            category: p.category.name,
            quantity: p.quantity,
            unit: p.unit,
            price: p.price,
            status: p.status,
            inspectionDeclared: p.inspectionDeclared,
            inspectionRegistry: p.inspectionRegistry,
            photos: p.images.length,
            createdAt: p.createdAt.toISOString(),
          })),
        demands: demands
          .all()
          .filter((d) => d.buyerId === userId)
          .map((d) => ({
            id: d.id,
            productName: d.productName,
            quantity: d.quantity,
            unit: d.unit,
            maxPrice: d.maxPrice,
            neededUntil: d.neededUntil,
            deliveryCity: d.deliveryCity,
            deliveryState: d.deliveryState,
            status: d.status,
            createdAt: d.createdAt.toISOString(),
          })),
        offers: [],
        orders: [],
        messagesSent: [],
        reviewsGiven: [],
        reviewsReceived: [],
        favoriteProducers: [],
      }
    },
  }
}

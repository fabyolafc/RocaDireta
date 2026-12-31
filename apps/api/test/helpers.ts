import { randomUUID } from 'node:crypto'

import type { LlmClient } from '../src/ai/llm.js'
import { createApp } from '../src/app.js'
import type { Mailer } from '../src/mail/mailer.js'
import { MAX_IMAGES_PER_PRODUCT } from '../src/domain/imageFiles.js'
import { cityKey } from '../src/domain/cities.js'
import {
  firstName,
  type ProductRepository,
  type ProductWriteData,
  type StoredImage,
} from '../src/repositories/productRepository.js'
import {
  EMAIL_IN_USE_MESSAGE,
  type CreateUserData,
  type UserRepository,
} from '../src/repositories/userRepository.js'
import type { PublicUser, UserWithPassword } from '../src/types/auth.js'
import type { Category, Page, Product } from '../src/types/product.js'
import { conflict } from '../src/utils/errors.js'
import { createTokenService } from '../src/utils/token.js'
import { createInMemoryDemandRepository } from './inMemoryDemands.js'
import { createInMemoryConversationRepository } from './inMemoryConversations.js'
import { createInMemoryMessageRepository } from './inMemoryMessages.js'
import { createInMemoryOrderRepository } from './inMemoryOrders.js'
import { createInMemoryFavoriteRepository, createInMemoryReviewRepository } from './inMemoryReputation.js'
import { createInMemoryAccountRepository } from './inMemoryAccount.js'
import { createBackgroundQueue, createInMemoryPasswordRepository, createMemoryMailer } from './inMemoryPasswords.js'

export const TEST_SECRET = 'test-secret-with-at-least-32-characters!!'

/** Como fica gravado: inclui o aceite dos termos (que a API não devolve). */
export type StoredUser = UserWithPassword &
  Partial<Pick<CreateUserData, 'termsVersion' | 'termsAcceptedAt'>> & { deletedAt?: Date }

/** Repositório em memória com o mesmo contrato do repositório Prisma. */
export function createInMemoryUserRepository(): UserRepository & {
  all(): StoredUser[]
  setPasswordHash(id: string, passwordHash: string): void
  avatars(): Map<string, StoredImage & { userId: string }>
  /** Como a anonimização do Prisma: troca os dados e marca deletedAt. */
  markDeleted(id: string, data: Omit<StoredUser, 'id' | 'role' | 'state' | 'createdAt'>): void
} {
  const users = new Map<string, StoredUser>()
  const avatars = new Map<string, StoredImage & { userId: string }>()

  function setAvatarId(id: string, avatarId: string | null): PublicUser {
    const user = users.get(id)
    if (!user) throw new Error('usuário inexistente no teste')
    for (const [key, avatar] of avatars) if (avatar.userId === id && key !== avatarId) avatars.delete(key)
    const updated = { ...user, avatarId }
    users.set(id, updated)
    return toPublic(updated)
  }

  // Como o select do Prisma: sem hash da senha nem dados do aceite.
  const toPublic = ({
    passwordHash: _omit,
    termsVersion: _v,
    termsAcceptedAt: _a,
    deletedAt: _d,
    ...user
  }: StoredUser): PublicUser => user

  return {
    all: () => [...users.values()],
    avatars: () => avatars,

    markDeleted(id, data) {
      const user = users.get(id)
      if (!user) throw new Error('usuário inexistente no teste')
      for (const [key, avatar] of avatars) if (avatar.userId === id) avatars.delete(key)
      users.set(id, { ...user, ...data })
    },

    async setAvatar(userId, image) {
      const avatarId = randomUUID()
      avatars.set(avatarId, { ...image, userId })
      return setAvatarId(userId, avatarId)
    },

    async removeAvatar(userId) {
      return setAvatarId(userId, null)
    },

    async findAvatar(avatarId) {
      const avatar = avatars.get(avatarId)
      return avatar ? { mimeType: avatar.mimeType, data: avatar.data } : null
    },

    setPasswordHash(id, passwordHash) {
      const user = users.get(id)
      if (!user) throw new Error('usuário inexistente no teste')
      users.set(id, { ...user, passwordHash })
    },

    async findByEmail(email) {
      return [...users.values()].find((u) => u.email === email && !u.deletedAt) ?? null
    },

    async findById(id) {
      const user = users.get(id)
      return user && !user.deletedAt ? toPublic(user) : null
    },

    async update(id, { producerProfile, ...data }) {
      const user = users.get(id)
      if (!user) throw new Error('usuário inexistente no teste')
      const updated: UserWithPassword = {
        ...user,
        ...data,
        producerProfile:
          user.producerProfile && producerProfile ? { ...user.producerProfile, ...producerProfile } : user.producerProfile,
      }
      users.set(id, updated)
      return toPublic(updated)
    },

    async create(data: CreateUserData) {
      if ([...users.values()].some((u) => u.email === data.email)) {
        throw conflict(EMAIL_IN_USE_MESSAGE)
      }
      const user: StoredUser = {
        ...data,
        id: randomUUID(),
        avatarId: null,
        createdAt: new Date(),
      }
      users.set(user.id, user)
      return toPublic(user)
    },
  }
}

export const CATEGORIES = {
  vegetables: { id: '11111111-1111-4111-8111-111111111111', name: 'Hortaliças', slug: 'hortalicas', icon: null, active: true },
  fruits: { id: '22222222-2222-4222-8222-222222222222', name: 'Frutas', slug: 'frutas', icon: null, active: true },
  retired: { id: '33333333-3333-4333-8333-333333333333', name: 'Antiga', slug: 'antiga', icon: null, active: false },
  // "Ovos" vem depois de "Outros" na ordem alfabética: prova que "Outros" vai para o fim.
  other: { id: '44444444-4444-4444-8444-444444444444', name: 'Outros', slug: 'outros', icon: 'puzzle', active: true },
  eggs: { id: '55555555-5555-4555-8555-555555555555', name: 'Ovos', slug: 'ovos', icon: null, active: true },
  meat: { id: '66666666-6666-4666-8666-666666666666', name: 'Carnes e aves', slug: 'carnes-e-aves', icon: 'meat', active: true },
  fish: { id: '77777777-7777-4777-8777-777777777777', name: 'Peixes', slug: 'peixes', icon: 'fish', active: true },
  // Usadas pelo seed de demonstração (scripts/seed-demo.mjs) contra a API de e2e.
  roots: { id: '88888888-8888-4888-8888-888888888888', name: 'Legumes e raízes', slug: 'legumes-e-raizes', icon: 'carrot', active: true },
  dairy: { id: '99999999-9999-4999-8999-999999999999', name: 'Laticínios', slug: 'laticinios', icon: 'milk', active: true },
  honey: { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', name: 'Mel e derivados', slug: 'mel-e-derivados', icon: 'droplet', active: true },
} as const

/**
 * Repositório de produtos em memória. A busca reproduz só o essencial; as
 * regras exatas da query Prisma são testadas em buildPublicSearchWhere.
 */
export function createInMemoryProductRepository(
  users: ReturnType<typeof createInMemoryUserRepository>,
): ProductRepository & { all(): Product[] } {
  const products = new Map<string, Product>()
  const images = new Map<string, StoredImage & { productId: string }>()
  const categories = Object.values(CATEGORIES)
  const imagesOf = (productId: string) =>
    [...images.entries()].filter(([, img]) => img.productId === productId).map(([id]) => ({ id }))
  // Como o Prisma (join a cada leitura): fotos e dados do produtor vêm do estado atual.
  function producerOf(producerId: string): Product['producer'] {
    const producer = users.all().find((u) => u.id === producerId)
    if (!producer) throw new Error('produtor inexistente no teste')
    return {
      id: producer.id,
      firstName: firstName(producer.name),
      farmName: producer.producerProfile?.farmName ?? null,
      productionType: producer.producerProfile?.productionType ?? null,
      about: producer.producerProfile?.description ?? null,
      slogan: producer.producerProfile?.slogan ?? null,
      avatarId: producer.avatarId,
      city: producer.city,
      state: producer.state,
      memberSince: producer.createdAt,
    }
  }
  const withImages = (p: Product): Product => ({ ...p, images: imagesOf(p.id), producer: producerOf(p.producer.id) })

  const category = (id: string) => categories.find((c) => c.id === id)

  function page<T>(items: T[], p: number, size: number): Page<T> {
    return {
      items: items.slice((p - 1) * size, p * size),
      page: p,
      pageSize: size,
      total: items.length,
      totalPages: Math.ceil(items.length / size),
    }
  }

  function build(id: string, producerId: string, data: ProductWriteData, createdAt: Date): Product {
    const cat = category(data.categoryId)
    if (!cat) throw new Error('categoria inexistente no teste')
    return {
      id,
      name: data.name,
      description: data.description,
      category: { id: cat.id, name: cat.name, slug: cat.slug },
      quantity: data.quantity,
      unit: data.unit,
      price: Number(data.price).toFixed(2),
      availableDate: data.availableDate,
      deliveryAvailable: data.deliveryAvailable,
      pickupAvailable: data.pickupAvailable,
      status: data.status,
      inspectionDeclared: data.inspectionDeclared,
      inspectionRegistry: data.inspectionRegistry,
      images: imagesOf(id),
      producer: producerOf(producerId),
      createdAt,
      updatedAt: new Date(),
    }
  }

  const toWrite = (p: Product): ProductWriteData => ({
    name: p.name,
    description: p.description,
    categoryId: p.category.id,
    quantity: p.quantity,
    unit: p.unit,
    price: p.price,
    availableDate: p.availableDate,
    deliveryAvailable: p.deliveryAvailable,
    pickupAvailable: p.pickupAvailable,
    status: p.status,
    inspectionDeclared: p.inspectionDeclared,
    inspectionRegistry: p.inspectionRegistry,
  })

  return {
    all: () => [...products.values()].map(withImages),

    async listActiveCategories(): Promise<Category[]> {
      // Mesma ordem do Prisma (orderBy name).
      return categories
        .filter((c) => c.active)
        .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
        .map(({ active: _a, ...c }) => c)
    },

    async findActiveCategory(id) {
      const c = category(id)
      if (!c || !c.active) return null
      const { active: _a, ...rest } = c
      return rest
    },

    async findById(id) {
      const product = products.get(id)
      return product ? withImages(product) : null
    },

    async addImage(productId, image) {
      if (imagesOf(productId).length >= MAX_IMAGES_PER_PRODUCT) return 'LIMIT'
      const id = randomUUID()
      images.set(id, { ...image, productId })
      return { id }
    },

    async removeImage(productId, imageId) {
      if (images.get(imageId)?.productId !== productId) return false
      return images.delete(imageId)
    },

    async findImage(imageId) {
      const image = images.get(imageId)
      return image ? { mimeType: image.mimeType, data: image.data } : null
    },

    async create(producerId, data) {
      const product = build(randomUUID(), producerId, data, new Date())
      products.set(product.id, product)
      return withImages(product)
    },

    async update(id, data) {
      const current = products.get(id)
      if (!current) throw new Error('produto inexistente no teste')
      const updated = build(id, current.producer.id, { ...toWrite(current), ...data }, current.createdAt)
      products.set(id, updated)
      return withImages(updated)
    },

    async searchPublic(filters) {
      const q = filters.q?.toLowerCase()
      const items = [...products.values()].map(withImages).filter(
        (p) =>
          p.status === 'ACTIVE' &&
          Number(p.quantity) > 0 &&
          category(p.category.id)?.active &&
          (!q || p.name.toLowerCase().includes(q)) &&
          (!filters.categoryId || p.category.id === filters.categoryId) &&
          (!filters.producerId || p.producer.id === filters.producerId) &&
          (!filters.state || p.producer.state === filters.state) &&
          (!filters.city || cityKey(p.producer.city) === cityKey(filters.city)),
      )
      // Mesma ordem do Prisma: mais novos primeiro (o Map guarda a ordem de criação) ou por preço.
      items.reverse()
      if (filters.sort !== 'recent') {
        const direction = filters.sort === 'price_asc' ? 1 : -1
        items.sort((a, b) => direction * (Number(a.price) - Number(b.price)))
      }
      return page(items, filters.page, filters.pageSize)
    },

    async listByProducer(producerId, p, size) {
      // Mesma ordem do Prisma: ativos primeiro e, entre eles, os alterados por último.
      const mine = [...products.values()]
        .filter((x) => x.producer.id === producerId)
        .sort(
          (a, b) =>
            a.status.localeCompare(b.status) ||
            b.updatedAt.getTime() - a.updatedAt.getTime() ||
            a.id.localeCompare(b.id),
        )
      return page(mine.map(withImages), p, size)
    },

    async findProducer(id) {
      const user = users.all().find((u) => u.id === id)
      return user?.role === 'PRODUCER' && !user.deletedAt ? producerOf(id) : null
    },
  }
}

/** Data fixa "de hoje" nos testes, para que prazos não dependam do relógio real. */
export const TEST_TODAY = '2026-12-11'

export function buildTestApp(
  options: {
    today?: () => string
    llm?: LlmClient | null
    mailer?: Mailer | null
    now?: () => Date
    trustProxy?: number
  } = {},
) {
  const users = createInMemoryUserRepository()
  const products = createInMemoryProductRepository(users)
  const demands = createInMemoryDemandRepository({
    users,
    products,
    categories: Object.values(CATEGORIES),
  })
  const orders = createInMemoryOrderRepository({ users, products, demands })
  const conversations = createInMemoryConversationRepository({ users, products, messages: () => messages })
  const messages = createInMemoryMessageRepository({ orders, conversations })
  const reviews = createInMemoryReviewRepository(users)
  const favorites = createInMemoryFavoriteRepository(products)
  const accounts = createInMemoryAccountRepository({ users, products, demands, orders, favorites })
  const tokens = createTokenService(TEST_SECRET, '15m')
  const passwords = createInMemoryPasswordRepository(users)
  const mailer = options.mailer === undefined ? createMemoryMailer() : options.mailer
  const background = createBackgroundQueue()
  const app = createApp({
    webOrigin: 'http://localhost:5173',
    users,
    products,
    demands,
    orders,
    messages,
    conversations,
    reviews,
    favorites,
    accounts,
    checkDatabase: async () => undefined,
    tokens,
    passwords,
    mailer,
    runInBackground: background.run,
    now: options.now,
    today: options.today ?? (() => TEST_TODAY),
    llm: options.llm ?? null,
    aiLogger: () => undefined,
    trustProxy: options.trustProxy,
  })
  return { app, users, products, demands, orders, messages, conversations, reviews, favorites, tokens, passwords, mailer, background }
}

export const validBuyer = {
  name: 'Restaurante Sabor da Terra',
  email: 'compras@sabordaterra.test',
  password: 'senha-segura-123',
  city: 'Campinas',
  state: 'SP',
  role: 'BUYER',
  acceptTerms: true,
} as const

export const validProducer = {
  name: 'Maria Produtora',
  email: 'maria@sitio.test',
  password: 'senha-segura-456',
  city: 'Atibaia',
  state: 'SP',
  role: 'PRODUCER',
  producerProfile: { farmName: 'Sítio Boa Vista', productionType: 'orgânico' },
  acceptTerms: true,
} as const

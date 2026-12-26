import { Prisma, type PrismaClient } from '@prisma/client'

import { citySpellings } from '../domain/cities.js'
import type { ProductSearchInput } from '../schemas/product.js'
import { isImageType, MAX_IMAGES_PER_PRODUCT, type StoredImage } from '../domain/imageFiles.js'
import type { Category, Page, Product, ProductImageRef, ProductProducer, ProductStatus, Unit } from '../types/product.js'
import { dbDateToIso, isoDateToDb } from '../utils/date.js'
import { DELETED_NAME } from '../types/account.js'

export interface ProductWriteData {
  name: string
  description: string | null
  categoryId: string
  quantity: string
  unit: Unit
  price: string
  availableDate: string
  deliveryAvailable: boolean
  pickupAvailable: boolean
  status: ProductStatus
  inspectionDeclared: boolean
  inspectionRegistry: string | null
}

export interface ProductRepository {
  listActiveCategories(): Promise<Category[]>
  findActiveCategory(id: string): Promise<Category | null>
  findById(id: string): Promise<Product | null>
  create(producerId: string, data: ProductWriteData): Promise<Product>
  update(id: string, data: Partial<ProductWriteData>): Promise<Product>
  /** Catálogo público: só ativos, com estoque e de categoria ativa. */
  searchPublic(filters: ProductSearchInput): Promise<Page<Product>>
  listByProducer(producerId: string, page: number, pageSize: number): Promise<Page<Product>>
  /** Dados públicos de um produtor; null se o usuário não existe ou não é produtor. */
  findProducer(id: string): Promise<ProductProducer | null>
  /**
   * Grava uma foto. Devolve 'LIMIT' se o produto já tem MAX_IMAGES_PER_PRODUCT
   * (checado de forma atômica, para dois envios simultâneos não passarem do limite).
   */
  addImage(productId: string, image: StoredImage): Promise<ProductImageRef | 'LIMIT'>
  /** Remove a foto se ela for do produto; false se não existir nele. */
  removeImage(productId: string, imageId: string): Promise<boolean>
  findImage(imageId: string): Promise<StoredImage | null>
}

export type { StoredImage } from '../domain/imageFiles.js'

// ---------------------------------------------------------------------------
// Regras da busca pública (função pura, testada sem banco).
// ---------------------------------------------------------------------------

export function buildPublicSearchWhere(filters: ProductSearchInput): Prisma.ProductWhereInput {
  const where: Prisma.ProductWhereInput = {
    // Invariantes: nunca removíveis por filtro do cliente.
    status: 'ACTIVE',
    quantity: { gt: 0 },
    category: { active: true },
  }

  if (filters.q) {
    where.OR = [
      { name: { contains: filters.q, mode: 'insensitive' } },
      { description: { contains: filters.q, mode: 'insensitive' } },
    ]
  }
  if (filters.categoryId) where.categoryId = filters.categoryId
  if (filters.producerId) where.producerId = filters.producerId
  if (filters.state || filters.city) {
    where.producer = {
      ...(filters.state ? { state: filters.state } : {}),
      ...(filters.city ? { city: { in: citySpellings(filters.city, filters.state), mode: 'insensitive' } } : {}),
    }
  }
  if (filters.delivery === true) where.deliveryAvailable = true
  if (filters.pickup === true) where.pickupAvailable = true
  if (filters.maxPrice) where.price = { lte: filters.maxPrice }

  return where
}

export function buildPublicSearchOrderBy(
  sort: ProductSearchInput['sort'],
): Prisma.ProductOrderByWithRelationInput[] {
  // id como desempate garante paginação estável.
  switch (sort) {
    case 'price_asc':
      return [{ price: 'asc' }, { id: 'asc' }]
    case 'price_desc':
      return [{ price: 'desc' }, { id: 'asc' }]
    case 'recent':
      return [{ createdAt: 'desc' }, { id: 'asc' }]
  }
}

// ---------------------------------------------------------------------------
// Implementação Prisma
// ---------------------------------------------------------------------------

/** Campos do produtor que podem ser exibidos publicamente (sem e-mail nem telefone). */
export const producerSelect = {
  id: true,
  name: true,
  city: true,
  state: true,
  createdAt: true,
  producerProfile: { select: { farmName: true, description: true, productionType: true, slogan: true } },
  avatar: { select: { id: true } },
} satisfies Prisma.UserSelect

const productInclude = {
  category: { select: { id: true, name: true, slug: true } },
  // Só os ids: os bytes nunca vêm junto com o produto.
  images: { select: { id: true }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] },
  producer: { select: producerSelect },
} satisfies Prisma.ProductInclude

type ProductRow = Prisma.ProductGetPayload<{ include: typeof productInclude }>
type ProducerRow = Prisma.UserGetPayload<{ select: typeof producerSelect }>

/** Primeiro nome, para exibir o produtor sem expor o nome completo. */
export function firstName(fullName: string): string {
  // Quem excluiu a conta aparece como "Conta excluída", não como "Conta".
  if (fullName === DELETED_NAME) return DELETED_NAME
  return fullName.trim().split(/\s+/)[0] ?? ''
}

export function toProducer(row: ProducerRow): ProductProducer {
  return {
    id: row.id,
    firstName: firstName(row.name),
    farmName: row.producerProfile?.farmName ?? null,
    productionType: row.producerProfile?.productionType ?? null,
    about: row.producerProfile?.description ?? null,
    slogan: row.producerProfile?.slogan ?? null,
    avatarId: row.avatar?.id ?? null,
    city: row.city,
    state: row.state,
    memberSince: row.createdAt,
  }
}

function toProduct(row: ProductRow): Product {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    category: row.category,
    quantity: row.quantity.toString(),
    unit: row.unit,
    price: row.price.toFixed(2),
    availableDate: dbDateToIso(row.availableDate),
    deliveryAvailable: row.deliveryAvailable,
    pickupAvailable: row.pickupAvailable,
    status: row.status,
    inspectionDeclared: row.inspectionDeclared,
    inspectionRegistry: row.inspectionRegistry,
    images: row.images,
    producer: toProducer(row.producer),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }
}

function toDbData(data: Partial<ProductWriteData>) {
  const { availableDate, ...rest } = data
  return {
    ...rest,
        ...(availableDate ? { availableDate: isoDateToDb(availableDate) } : {}),
  }
}

export function toPage<T>(items: T[], total: number, page: number, pageSize: number): Page<T> {
  return { items, page, pageSize, total, totalPages: Math.ceil(total / pageSize) }
}

export function createPrismaProductRepository(prisma: PrismaClient): ProductRepository {
  return {
    async listActiveCategories() {
      return prisma.category.findMany({
        where: { active: true },
        select: { id: true, name: true, slug: true, icon: true },
        orderBy: { name: 'asc' },
      })
    },

    async findActiveCategory(id) {
      return prisma.category.findFirst({
        where: { id, active: true },
        select: { id: true, name: true, slug: true, icon: true },
      })
    },

    async findById(id) {
      const row = await prisma.product.findUnique({ where: { id }, include: productInclude })
      return row ? toProduct(row) : null
    },

    async create(producerId, data) {
      const row = await prisma.product.create({
        data: {
          producerId,
          categoryId: data.categoryId,
          name: data.name,
          description: data.description,
          quantity: data.quantity,
          unit: data.unit,
          price: data.price,
          availableDate: isoDateToDb(data.availableDate),
          deliveryAvailable: data.deliveryAvailable,
          pickupAvailable: data.pickupAvailable,
          status: data.status,
          inspectionDeclared: data.inspectionDeclared,
          inspectionRegistry: data.inspectionRegistry,
        },
        include: productInclude,
      })
      return toProduct(row)
    },

    async update(id, data) {
      const row = await prisma.product.update({
        where: { id },
        data: toDbData(data),
        include: productInclude,
      })
      return toProduct(row)
    },

    async searchPublic(filters) {
      const where = buildPublicSearchWhere(filters)
      const [rows, total] = await prisma.$transaction([
        prisma.product.findMany({
          where,
          include: productInclude,
          orderBy: buildPublicSearchOrderBy(filters.sort),
          skip: (filters.page - 1) * filters.pageSize,
          take: filters.pageSize,
        }),
        prisma.product.count({ where }),
      ])
      return toPage(rows.map(toProduct), total, filters.page, filters.pageSize)
    },

    async addImage(productId, image) {
      return prisma.$transaction(async (tx) => {
        // Trava a linha do produto: envios simultâneos esperam aqui e veem a contagem atualizada.
        await tx.$queryRaw`SELECT id FROM "Product" WHERE id = ${productId}::uuid FOR UPDATE`
        const count = await tx.productImage.count({ where: { productId } })
        if (count >= MAX_IMAGES_PER_PRODUCT) return 'LIMIT' as const
        return tx.productImage.create({
          data: { productId, mimeType: image.mimeType, data: image.data, sizeBytes: image.data.length },
          select: { id: true },
        })
      })
    },

    async removeImage(productId, imageId) {
      const { count } = await prisma.productImage.deleteMany({ where: { id: imageId, productId } })
      return count > 0
    },

    async findImage(imageId) {
      const row = await prisma.productImage.findUnique({
        where: { id: imageId },
        select: { mimeType: true, data: true },
      })
      // O CHECK do banco garante o tipo; a checagem aqui só estreita o tipo do TS.
      if (!row || !isImageType(row.mimeType)) return null
      return { mimeType: row.mimeType, data: row.data }
    },

    async listByProducer(producerId, page, pageSize) {
      const where = { producerId }
      const [rows, total] = await prisma.$transaction([
        prisma.product.findMany({
          where,
          include: productInclude,
          orderBy: [{ status: 'asc' }, { updatedAt: 'desc' }, { id: 'asc' }],
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
        prisma.product.count({ where }),
      ])
      return toPage(rows.map(toProduct), total, page, pageSize)
    },

    async findProducer(id) {
      const row = await prisma.user.findFirst({ where: { id, role: 'PRODUCER', deletedAt: null }, select: producerSelect })
      return row ? toProducer(row) : null
    },
  }
}

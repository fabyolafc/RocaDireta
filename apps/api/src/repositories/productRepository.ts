import { Prisma, type PrismaClient } from '@prisma/client'

import type { ProductSearchInput } from '../schemas/product.js'
import type { Category, Page, Product, ProductStatus, Unit } from '../types/product.js'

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
}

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
  if (filters.state || filters.city) {
    where.producer = {
      ...(filters.state ? { state: filters.state } : {}),
      ...(filters.city ? { city: { equals: filters.city, mode: 'insensitive' } } : {}),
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

const productInclude = {
  category: { select: { id: true, name: true, slug: true } },
  producer: {
    select: {
      id: true,
      city: true,
      state: true,
      producerProfile: { select: { farmName: true } },
    },
  },
} satisfies Prisma.ProductInclude

type ProductRow = Prisma.ProductGetPayload<{ include: typeof productInclude }>

function toProduct(row: ProductRow): Product {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    category: row.category,
    quantity: row.quantity.toString(),
    unit: row.unit,
    price: row.price.toFixed(2),
    availableDate: row.availableDate.toISOString().slice(0, 10),
    deliveryAvailable: row.deliveryAvailable,
    pickupAvailable: row.pickupAvailable,
    status: row.status,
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

function toDbData(data: Partial<ProductWriteData>) {
  const { availableDate, ...rest } = data
  return {
    ...rest,
    // Coluna DATE: meia-noite UTC do dia informado.
    ...(availableDate ? { availableDate: new Date(`${availableDate}T00:00:00.000Z`) } : {}),
  }
}

function toPage<T>(items: T[], total: number, page: number, pageSize: number): Page<T> {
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
          availableDate: new Date(`${data.availableDate}T00:00:00.000Z`),
          deliveryAvailable: data.deliveryAvailable,
          pickupAvailable: data.pickupAvailable,
          status: data.status,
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

    async listByProducer(producerId, page, pageSize) {
      const where = { producerId }
      const [rows, total] = await prisma.$transaction([
        prisma.product.findMany({
          where,
          include: productInclude,
          orderBy: [{ status: 'asc' }, { updatedAt: 'desc' }],
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
        prisma.product.count({ where }),
      ])
      return toPage(rows.map(toProduct), total, page, pageSize)
    },
  }
}

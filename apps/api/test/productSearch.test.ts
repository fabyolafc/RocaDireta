import { describe, expect, it } from 'vitest'

import {
  buildPublicSearchOrderBy,
  buildPublicSearchWhere,
} from '../src/repositories/productRepository.js'
import { productSearchSchema } from '../src/schemas/product.js'

// Testa a query real enviada ao Prisma na busca pública, sem banco.

const parse = (query: Record<string, string>) => productSearchSchema.parse(query)

describe('buildPublicSearchWhere', () => {
  it('sempre exige produto ativo, com estoque e de categoria ativa', () => {
    expect(buildPublicSearchWhere(parse({}))).toEqual({
      status: 'ACTIVE',
      quantity: { gt: 0 },
      category: { active: true },
    })
  })

  it('mantém as invariantes mesmo com todos os filtros', () => {
    const where = buildPublicSearchWhere(
      parse({
        q: 'alface',
        categoryId: '11111111-1111-4111-8111-111111111111',
        state: 'mg',
        city: 'Uberlândia',
        delivery: 'true',
        pickup: 'true',
        maxPrice: '10,5',
      }),
    )

    expect(where).toMatchObject({
      status: 'ACTIVE',
      quantity: { gt: 0 },
      category: { active: true },
      categoryId: '11111111-1111-4111-8111-111111111111',
      producer: { state: 'MG', city: { in: ['Uberlândia', 'Uberlandia'], mode: 'insensitive' } },
      deliveryAvailable: true,
      pickupAvailable: true,
      price: { lte: '10.5' },
    })
    expect(where.OR).toEqual([
      { name: { contains: 'alface', mode: 'insensitive' } },
      { description: { contains: 'alface', mode: 'insensitive' } },
    ])
  })

  it('delivery=false não filtra (não esconde quem entrega)', () => {
    const where = buildPublicSearchWhere(parse({ delivery: 'false' }))

    expect(where).not.toHaveProperty('deliveryAvailable')
  })
})

describe('buildPublicSearchOrderBy', () => {
  it.each([
    ['recent', [{ createdAt: 'desc' }, { id: 'asc' }]],
    ['price_asc', [{ price: 'asc' }, { id: 'asc' }]],
    ['price_desc', [{ price: 'desc' }, { id: 'asc' }]],
  ] as const)('%s tem desempate estável por id', (sort, expected) => {
    expect(buildPublicSearchOrderBy(sort)).toEqual(expected)
  })
})

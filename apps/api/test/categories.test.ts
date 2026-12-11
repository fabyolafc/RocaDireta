import { describe, expect, it } from 'vitest'

import { categoryIdForMatching, isCatchAllCategory, withCatchAllLast } from '../src/domain/categories.js'
import { scoreMatch, type MatchDemand, type MatchProduct } from '../src/domain/matching.js'

const veg = { id: 'veg', slug: 'hortalicas' }
const other = { id: 'other', slug: 'outros' }

const product = (categoryId: string): MatchProduct => ({
  name: 'Cogumelo shiitake',
  categoryId,
  quantity: '10',
  unit: 'KG',
  price: '40.00',
  producerCity: 'Campinas',
  producerState: 'SP',
})

const demand = (category: { id: string; slug: string }): MatchDemand => ({
  productName: 'Mudas de alecrim',
  categoryId: categoryIdForMatching(category),
  quantity: '10',
  unit: 'KG',
  maxPrice: null,
  deliveryCity: 'Campinas',
  deliveryState: 'SP',
})

describe('categoria "Outros"', () => {
  it('não dá pontos de "mesma categoria" no matching', () => {
    const result = scoreMatch(product(other.id), demand(other))

    expect(result.criteria.produto).toBe(0)
    expect(result.reasons).toContain('Produto diferente do pedido.')
  })

  it('categoria normal continua valendo 15 pontos (cenário de controle)', () => {
    expect(scoreMatch(product(veg.id), demand(veg)).criteria.produto).toBe(15)
  })

  it('nome igual continua valendo 40, mesmo em "Outros"', () => {
    const result = scoreMatch({ ...product(other.id), name: 'Mudas de alecrim' }, demand(other))
    expect(result.criteria.produto).toBe(40)
  })

  it('categoryIdForMatching: "Outros" e ausente viram null; as demais mantêm o id', () => {
    expect(categoryIdForMatching(other)).toBeNull()
    expect(categoryIdForMatching(null)).toBeNull()
    expect(categoryIdForMatching(veg)).toBe('veg')
  })

  it('withCatchAllLast move só "Outros" para o fim e preserva o resto da ordem', () => {
    const list = [{ slug: 'frutas' }, { slug: 'outros' }, { slug: 'ovos' }]
    expect(withCatchAllLast(list).map((c) => c.slug)).toEqual(['frutas', 'ovos', 'outros'])
    expect(isCatchAllCategory({ slug: 'ovos' })).toBe(false)
  })
})

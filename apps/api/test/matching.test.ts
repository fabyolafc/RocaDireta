import { describe, expect, it } from 'vitest'

import { normalizeText, scoreMatch, type MatchDemand, type MatchProduct } from '../src/domain/matching.js'

const VEG = 'veg'
const product: MatchProduct = {
  name: 'Tomate',
  categoryId: VEG,
  quantity: '50',
  unit: 'KG',
  price: '6.50',
  producerCity: 'Belo Horizonte',
  producerState: 'MG',
}
const demand: MatchDemand = {
  productName: 'tomate',
  categoryId: VEG,
  quantity: '40',
  unit: 'KG',
  maxPrice: '7.00',
  deliveryCity: 'Belo Horizonte',
  deliveryState: 'MG',
}

describe('scoreMatch', () => {
  it('dá 100 quando produto, cidade, quantidade e preço atendem', () => {
    const result = scoreMatch(product, demand)
    expect(result.score).toBe(100)
    expect(result.criteria).toEqual({ produto: 40, proximidade: 30, quantidade: 20, preco: 10 })
  })

  it('aceita acento e caixa diferentes, e variedade do produto pedido', () => {
    expect(normalizeText('  Alface   CRESPA ')).toBe('alface crespa')
    expect(scoreMatch({ ...product, name: 'Tomate Italiano' }, demand).criteria.produto).toBe(40)
    expect(scoreMatch({ ...product, name: 'Maçã' }, { ...demand, productName: 'maca' }).criteria.produto).toBe(40)
  })

  it('não trata semelhança de texto solta como mesmo produto', () => {
    // "tomateiro" começa com "tomate", mas não é "tomate " + variedade.
    const result = scoreMatch({ ...product, name: 'Tomateiro' }, demand)
    expect(result.criteria.produto).toBe(15) // só a mesma categoria
    expect(scoreMatch({ ...product, name: 'Batata', categoryId: 'outra' }, demand).criteria.produto).toBe(0)
  })

  it('proximidade usa cidade/UF declaradas, sem inventar distância', () => {
    expect(scoreMatch({ ...product, producerCity: 'Betim' }, demand).criteria.proximidade).toBe(15)
    expect(scoreMatch({ ...product, producerState: 'SP' }, demand).criteria.proximidade).toBe(0)
    const reasons = scoreMatch(product, demand).reasons.join(' ')
    expect(reasons).toContain('distância não calculada')
  })

  it('quantidade é proporcional ao estoque e limitada a 20', () => {
    expect(scoreMatch({ ...product, quantity: '10' }, demand).criteria.quantidade).toBe(5)
    expect(scoreMatch({ ...product, quantity: '1000' }, demand).criteria.quantidade).toBe(20)
  })

  it('preço máximo ausente não conta como dentro do limite', () => {
    const result = scoreMatch(product, { ...demand, maxPrice: null })
    expect(result.criteria.preco).toBe(0)
    expect(result.reasons).toContain('Comprador não informou preço máximo.')
  })

  it('preço acima do máximo não pontua; igual ao máximo pontua', () => {
    expect(scoreMatch({ ...product, price: '7.01' }, demand).criteria.preco).toBe(0)
    expect(scoreMatch({ ...product, price: '7.00' }, demand).criteria.preco).toBe(10)
  })

  it('unidades diferentes zeram quantidade e preço', () => {
    const result = scoreMatch({ ...product, unit: 'BOX' }, demand)
    expect(result.criteria.quantidade).toBe(0)
    expect(result.criteria.preco).toBe(0)
    expect(result.score).toBe(70)
  })
})

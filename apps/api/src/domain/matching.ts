import type { Unit } from '../types/product.js'
import { compareDecimal } from './demandRules.js'

/**
 * Pontuação determinística de compatibilidade entre um produto e uma demanda
 * (CLAUDE.md §10). Máximo de 100 pontos:
 *
 * | Critério    | Pontos | Regra |
 * |-------------|-------:|-------|
 * | produto     | 40     | nome normalizado igual, ou o nome do produto começa com o nome pedido seguido de espaço ("tomate italiano" atende "tomate") |
 * |             | 15     | nomes diferentes, mas mesma categoria (exceto "Outros", que chega aqui como null) |
 * | proximidade | 30     | mesma cidade e UF declaradas |
 * |             | 15     | mesma UF, cidade diferente |
 * | quantidade  | 0–20   | 20 × min(estoque / pedido, 1), só com a mesma unidade |
 * | preço       | 10     | preço ≤ preço máximo, só com a mesma unidade e se o comprador informou máximo |
 *
 * Não há coordenadas confiáveis no MVP: proximidade compara cidade/UF
 * declaradas e nunca estima distância. Preço máximo ausente não conta como
 * "dentro do limite". A pontuação é uma hipótese inicial, não garantia de
 * qualidade nem de disponibilidade.
 */

export interface MatchProduct {
  name: string
  categoryId: string
  quantity: string
  unit: Unit
  price: string
  producerCity: string
  producerState: string
}

export interface MatchDemand {
  productName: string
  categoryId: string | null
  quantity: string
  unit: Unit
  maxPrice: string | null
  deliveryCity: string
  deliveryState: string
}

export interface MatchResult {
  score: number
  criteria: { produto: number; proximidade: number; quantidade: number; preco: number }
  reasons: string[]
}

export function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

const round1 = (value: number) => Math.round(value * 10) / 10

export function scoreMatch(product: MatchProduct, demand: MatchDemand): MatchResult {
  const reasons: string[] = []

  const productName = normalizeText(product.name)
  const wanted = normalizeText(demand.productName)
  let produto = 0
  if (productName === wanted || productName.startsWith(`${wanted} `)) {
    produto = 40
    reasons.push('Produto igual ao pedido.')
  } else if (demand.categoryId !== null && demand.categoryId === product.categoryId) {
    produto = 15
    reasons.push('Produto diferente do pedido, mas da mesma categoria.')
  } else {
    reasons.push('Produto diferente do pedido.')
  }

  let proximidade = 0
  const sameState = product.producerState === demand.deliveryState
  if (sameState && normalizeText(product.producerCity) === normalizeText(demand.deliveryCity)) {
    proximidade = 30
    reasons.push('Produtor na mesma cidade da entrega (cidade/UF declaradas; distância não calculada).')
  } else if (sameState) {
    proximidade = 15
    reasons.push('Produtor no mesmo estado da entrega (distância não calculada).')
  } else {
    reasons.push('Produtor em outro estado.')
  }

  const sameUnit = product.unit === demand.unit
  let quantidade = 0
  if (!sameUnit) {
    reasons.push('Unidades diferentes: quantidade e preço não comparáveis.')
  } else {
    const ratio = Math.min(Number(product.quantity) / Number(demand.quantity), 1)
    quantidade = round1(20 * ratio)
    reasons.push(ratio >= 1 ? 'Estoque cobre a quantidade pedida.' : 'Estoque cobre só parte da quantidade pedida.')
  }

  let preco = 0
  if (demand.maxPrice === null) {
    reasons.push('Comprador não informou preço máximo.')
  } else if (sameUnit) {
    if (compareDecimal(product.price, demand.maxPrice) <= 0) {
      preco = 10
      reasons.push('Preço dentro do máximo do comprador.')
    } else {
      reasons.push('Preço acima do máximo do comprador.')
    }
  }

  return {
    score: round1(produto + proximidade + quantidade + preco),
    criteria: { produto, proximidade, quantidade, preco },
    reasons,
  }
}

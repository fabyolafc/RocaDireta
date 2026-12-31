import type { OrderRecord, OrderStatus } from '../types/order.js'

// Regras de negócio puras de pedidos (sem banco, sem HTTP).

export type OrderActor = 'BUYER' | 'PRODUCER'

/**
 * Quem pode levar o pedido de um status a outro. Qualquer transição fora
 * desta tabela é recusada.
 *
 * | De        | Para      | Quem       | Efeito no estoque (pedido do catálogo) |
 * |-----------|-----------|------------|----------------------------------------|
 * | PENDING   | ACCEPTED  | produtor   | baixa a quantidade (falha se faltar)   |
 * | PENDING   | REJECTED  | produtor   | —                                      |
 * | PENDING   | CANCELLED | comprador  | —                                      |
 * | ACCEPTED  | READY     | produtor   | —                                      |
 * | ACCEPTED  | CANCELLED | os dois    | devolve a quantidade                   |
 * | READY     | COMPLETED | comprador* | —                                      |
 * | READY     | CANCELLED | os dois    | devolve a quantidade                   |
 *
 * (*) É o comprador quem confirma que recebeu. O produtor só conclui se ele não
 * responder em 7 dias e não tiver avisado que não recebeu (`allowedOrderTransitions`).
 * REJECTED, COMPLETED e CANCELLED são finais.
 */
const ORDER_TRANSITIONS: Record<OrderActor, Partial<Record<OrderStatus, readonly OrderStatus[]>>> = {
  PRODUCER: {
    PENDING: ['ACCEPTED', 'REJECTED'],
    ACCEPTED: ['READY', 'CANCELLED'],
    READY: ['COMPLETED', 'CANCELLED'],
  },
  BUYER: {
    PENDING: ['CANCELLED'],
    ACCEPTED: ['CANCELLED'],
    READY: ['COMPLETED', 'CANCELLED'],
  },
}

export function canTransitionOrder(actor: OrderActor, from: OrderStatus, to: OrderStatus): boolean {
  return ORDER_TRANSITIONS[actor][from]?.includes(to) ?? false
}

/** Este papel pode, em algum momento, levar um pedido a este status? (403 x 409) */
export function everAllowedFor(actor: OrderActor, to: OrderStatus): boolean {
  return Object.values(ORDER_TRANSITIONS[actor]).some((targets) => targets.includes(to))
}

/** Prazo para o comprador responder depois que o pedido fica pronto. */
export const RECEIPT_DEADLINE_MS = 7 * 24 * 60 * 60 * 1000

type ReceiptState = Pick<OrderRecord, 'status' | 'readyAt' | 'notReceivedAt'>

/** Desde quando o produtor pode concluir sem o comprador; null se não puder. */
export function producerCanCompleteAt({ status, readyAt, notReceivedAt }: ReceiptState): Date | null {
  if (status !== 'READY' || !readyAt || notReceivedAt) return null
  return new Date(readyAt.getTime() + RECEIPT_DEADLINE_MS)
}

/** Próximos status que este participante pode escolher agora. */
export function allowedOrderTransitions(actor: OrderActor, order: ReceiptState, now: Date): OrderStatus[] {
  const targets = [...(ORDER_TRANSITIONS[actor][order.status] ?? [])]
  if (actor === 'BUYER') return targets
  const since = producerCanCompleteAt(order)
  return targets.filter((to) => to !== 'COMPLETED' || (since !== null && now >= since))
}

export const FINAL_ORDER_STATUSES: readonly OrderStatus[] = ['REJECTED', 'COMPLETED', 'CANCELLED']

/** Decimal em string ("12.5", "3") → inteiro escalado e número de casas. */
function toScaled(value: string): { int: bigint; scale: number } {
  if (!/^\d+(\.\d+)?$/.test(value)) throw new Error(`decimal inválido: ${value}`)
  const [int = '0', frac = ''] = value.split('.')
  return { int: BigInt(int + frac), scale: frac.length }
}

/**
 * Total do pedido = quantidade × preço unitário, arredondado para centavos
 * (meio para cima), em aritmética inteira: nunca passa por ponto flutuante.
 * Ex.: multiplyMoney("2.345", "6.50") === "15.24" (15.2425 → 15.24).
 */
export function multiplyMoney(quantity: string, unitPrice: string): string {
  const q = toScaled(quantity)
  const p = toScaled(unitPrice)
  const product = q.int * p.int
  const scale = q.scale + p.scale
  let cents: bigint
  if (scale <= 2) {
    cents = product * 10n ** BigInt(2 - scale)
  } else {
    const divisor = 10n ** BigInt(scale - 2)
    cents = product / divisor
    if ((product % divisor) * 2n >= divisor) cents += 1n
  }
  const text = cents.toString().padStart(3, '0')
  return `${text.slice(0, -2)}.${text.slice(-2)}`
}

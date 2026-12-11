import type { DemandRecord, DemandStatus, InterestStatus } from '../types/demand.js'

// Regras de negócio puras de demandas e ofertas (sem banco, sem HTTP).
// Cada transição de status permitida está listada aqui; qualquer outra é recusada.

/** Transições que o COMPRADOR pode fazer diretamente na demanda. */
const DEMAND_TRANSITIONS: Record<DemandStatus, readonly DemandStatus[]> = {
  OPEN: ['CLOSED', 'CANCELLED'],
  CLOSED: [],
  CANCELLED: [],
}

export function canTransitionDemand(from: DemandStatus, to: DemandStatus): boolean {
  return DEMAND_TRANSITIONS[from].includes(to)
}

export type InterestActor = 'PRODUCER' | 'BUYER'

/**
 * Transições de oferta por papel:
 * - produtor (dono da oferta): retirar uma oferta pendente;
 * - comprador (dono da demanda): aceitar ou recusar uma oferta pendente.
 * ACCEPTED, REJECTED e WITHDRAWN são finais (WITHDRAWN pode ser reenviada
 * como uma nova oferta, ver `canSubmitOffer`).
 */
const INTEREST_TRANSITIONS: Record<InterestActor, Partial<Record<InterestStatus, readonly InterestStatus[]>>> = {
  PRODUCER: { PENDING: ['WITHDRAWN'] },
  BUYER: { PENDING: ['ACCEPTED', 'REJECTED'] },
}

export function canTransitionInterest(
  actor: InterestActor,
  from: InterestStatus,
  to: InterestStatus,
): boolean {
  return INTEREST_TRANSITIONS[actor][from]?.includes(to) ?? false
}

/** Demanda aberta e dentro do prazo: a única que aceita ofertas. */
export function isAcceptingOffers(demand: Pick<DemandRecord, 'status' | 'neededUntil'>, today: string): boolean {
  return demand.status === 'OPEN' && demand.neededUntil >= today
}

export type OfferEligibility =
  | { ok: true; reuseInterestId?: string }
  | { ok: false; reason: 'DEMAND_CLOSED' | 'OWN_DEMAND' | 'ALREADY_OFFERED' }

/**
 * Pode este produtor enviar uma oferta para esta demanda?
 * Uma oferta retirada (WITHDRAWN) pode ser reenviada reaproveitando o registro,
 * já que o banco garante uma oferta por produtor e demanda.
 */
export function canSubmitOffer(params: {
  demand: Pick<DemandRecord, 'status' | 'neededUntil' | 'buyerId'>
  producerId: string
  existingStatus: InterestStatus | null
  existingId: string | null
  today: string
}): OfferEligibility {
  const { demand, producerId, existingStatus, existingId, today } = params
  if (demand.buyerId === producerId) return { ok: false, reason: 'OWN_DEMAND' }
  if (!isAcceptingOffers(demand, today)) return { ok: false, reason: 'DEMAND_CLOSED' }
  if (existingStatus === null) return { ok: true }
  if (existingStatus === 'WITHDRAWN' && existingId) return { ok: true, reuseInterestId: existingId }
  return { ok: false, reason: 'ALREADY_OFFERED' }
}

/**
 * Compara decimais em string ("12.5" vs "12.500") sem ponto flutuante.
 * Retorna -1, 0 ou 1. Entradas já validadas pelos schemas (dígitos e ponto).
 */
export function compareDecimal(a: string, b: string): -1 | 0 | 1 {
  const [ai = '0', af = ''] = a.split('.')
  const [bi = '0', bf = ''] = b.split('.')
  const scale = Math.max(af.length, bf.length)
  const toBig = (int: string, frac: string) => BigInt(int + frac.padEnd(scale, '0'))
  const x = toBig(ai, af)
  const y = toBig(bi, bf)
  return x === y ? 0 : x < y ? -1 : 1
}

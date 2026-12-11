import type { Unit } from './product'

export type DemandStatus = 'OPEN' | 'CLOSED' | 'CANCELLED'
export type DemandFrequency = 'ONCE' | 'WEEKLY' | 'BIWEEKLY' | 'MONTHLY'
export type InterestStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'WITHDRAWN'

export interface Demand {
  id: string
  productName: string
  category: { id: string; name: string; slug: string } | null
  quantity: string
  unit: Unit
  maxPrice: string | null
  neededUntil: string
  frequency: DemandFrequency
  deliveryCity: string
  deliveryState: string
  notes: string | null
  status: DemandStatus
  expired: boolean
  offerCount: number
  createdAt: string
  updatedAt: string
}

export interface Contact {
  name: string
  email: string
  phone: string | null
}

export interface Interest {
  id: string
  demandId: string
  quantityOffered: string
  priceOffered: string
  message: string | null
  status: InterestStatus
  product: { id: string; name: string } | null
  producer: { id: string; farmName: string | null; city: string; state: string }
  createdAt: string
  updatedAt: string
  contact?: Contact
}

export interface DemandDetail {
  demand: Demand
  isOwner: boolean
  myInterest: Interest | null
  interests?: Interest[]
}

export interface DemandPayload {
  productName: string
  categoryId?: string
  quantity: string
  unit: Unit
  maxPrice?: string
  neededUntil: string
  frequency: DemandFrequency
  deliveryCity: string
  deliveryState: string
  notes?: string
}

export interface OfferPayload {
  quantityOffered: string
  priceOffered: string
  message?: string
  productId?: string
}

export const FREQUENCY_LABELS: Record<DemandFrequency, string> = {
  ONCE: 'Uma vez',
  WEEKLY: 'Toda semana',
  BIWEEKLY: 'A cada 15 dias',
  MONTHLY: 'Todo mês',
}

export const FREQUENCIES = Object.keys(FREQUENCY_LABELS) as DemandFrequency[]

export function isFrequency(value: string): value is DemandFrequency {
  return (FREQUENCIES as string[]).includes(value)
}

export const INTEREST_STATUS_LABELS: Record<InterestStatus, string> = {
  PENDING: 'Aguardando resposta',
  ACCEPTED: 'Aceita',
  REJECTED: 'Não escolhida',
  WITHDRAWN: 'Retirada',
}

export function demandStatusLabel(demand: Pick<Demand, 'status' | 'expired'>): string {
  if (demand.status === 'OPEN') return demand.expired ? 'Prazo encerrado' : 'Recebendo ofertas'
  return demand.status === 'CLOSED' ? 'Encerrada' : 'Cancelada'
}

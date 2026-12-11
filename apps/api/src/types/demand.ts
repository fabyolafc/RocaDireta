import type { Unit } from './product.js'

export const DEMAND_STATUSES = ['OPEN', 'CLOSED', 'CANCELLED'] as const
export type DemandStatus = (typeof DEMAND_STATUSES)[number]

export const DEMAND_FREQUENCIES = ['ONCE', 'WEEKLY', 'BIWEEKLY', 'MONTHLY'] as const
export type DemandFrequency = (typeof DEMAND_FREQUENCIES)[number]

export const INTEREST_STATUSES = ['PENDING', 'ACCEPTED', 'REJECTED', 'WITHDRAWN'] as const
export type InterestStatus = (typeof INTEREST_STATUSES)[number]

/** Demanda como gravada. `buyerId` é interno: não sai na API para terceiros. */
export interface DemandRecord {
  id: string
  buyerId: string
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
  offerCount: number
  createdAt: Date
  updatedAt: Date
}

/** Demanda como a API expõe: sem o comprador, com o prazo já avaliado. */
export type Demand = Omit<DemandRecord, 'buyerId'> & {
  /** true quando a data limite já passou (a demanda não aceita mais ofertas). */
  expired: boolean
}

/** Contato liberado só entre as partes de uma oferta aceita. */
export interface Contact {
  name: string
  email: string
  phone: string | null
}

export interface InterestRecord {
  id: string
  demandId: string
  producerId: string
  quantityOffered: string
  priceOffered: string
  message: string | null
  status: InterestStatus
  product: { id: string; name: string } | null
  producer: { id: string; farmName: string | null; city: string; state: string }
  createdAt: Date
  updatedAt: Date
}

export type Interest = Omit<InterestRecord, 'producerId'> & {
  /** Preenchido só para as partes, e só depois do aceite. */
  contact?: Contact
}

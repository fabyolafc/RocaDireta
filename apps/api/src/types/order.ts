import type { Contact } from './demand.js'
import type { Unit } from './product.js'

export const ORDER_STATUSES = ['PENDING', 'ACCEPTED', 'REJECTED', 'READY', 'COMPLETED', 'CANCELLED'] as const
export type OrderStatus = (typeof ORDER_STATUSES)[number]

export const DELIVERY_METHODS = ['DELIVERY', 'PICKUP'] as const
export type DeliveryMethod = (typeof DELIVERY_METHODS)[number]

/** Participante do pedido como aparece para a outra parte. */
export interface OrderParty {
  id: string
  name: string
  farmName: string | null
  city: string
  state: string
}

export interface OrderEvent {
  status: OrderStatus
  /** Quem fez a mudança: comprador ou produtor do pedido. */
  actor: 'BUYER' | 'PRODUCER'
  note: string | null
  createdAt: Date
}

/** Pedido como gravado. Valores decimais em string. */
export interface OrderRecord {
  id: string
  buyerId: string
  producerId: string
  productId: string | null
  interestId: string | null
  /** Demanda de origem, quando o pedido veio de uma oferta aceita. */
  demandId: string | null
  productName: string
  unit: Unit
  quantity: string
  unitPrice: string
  totalPrice: string
  deliveryMethod: DeliveryMethod
  notes: string | null
  stockReserved: boolean
  status: OrderStatus
  buyer: OrderParty
  producer: OrderParty
  createdAt: Date
  updatedAt: Date
}

/** Pedido como a API devolve a um participante. */
export type Order = Omit<OrderRecord, 'buyerId' | 'producerId' | 'stockReserved'> & {
  /** Papel de quem está vendo. */
  myRole: 'BUYER' | 'PRODUCER'
  /** Status para os quais quem está vendo pode levar o pedido agora. */
  allowedTransitions: OrderStatus[]
}

export type OrderDetail = Order & {
  events: OrderEvent[]
  /** Contato da outra parte: só depois que o pedido foi aceito. */
  contact?: Contact
}

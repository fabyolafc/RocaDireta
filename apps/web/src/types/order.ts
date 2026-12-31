import type { Contact } from './demand'
import type { Unit } from './product'

export type OrderStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'READY' | 'COMPLETED' | 'CANCELLED'
export type DeliveryMethod = 'DELIVERY' | 'PICKUP'
export type OrderRole = 'BUYER' | 'PRODUCER'

export interface OrderParty {
  id: string
  name: string
  farmName: string | null
  city: string
  state: string
}

export interface Order {
  id: string
  productId: string | null
  interestId: string | null
  demandId: string | null
  productName: string
  unit: Unit
  quantity: string
  unitPrice: string
  totalPrice: string
  deliveryMethod: DeliveryMethod
  notes: string | null
  status: OrderStatus
  buyer: OrderParty
  producer: OrderParty
  myRole: OrderRole
  /** Próximos status que quem está vendo pode escolher (definidos pela API). */
  allowedTransitions: OrderStatus[]
  /** Quando o comprador avisou que não recebeu. */
  notReceivedAt: string | null
  /** Pedido pronto sem resposta: a partir daqui o produtor também pode concluir. */
  producerCanCompleteAt: string | null
  createdAt: string
  updatedAt: string
}

export interface OrderEvent {
  status: OrderStatus
  actor: OrderRole
  note: string | null
  /** Aviso "não recebi" do comprador; o status não mudou. */
  notReceived: boolean
  createdAt: string
}

export type OrderDetail = Order & { events: OrderEvent[]; contact?: Contact }

/** Item da lista de pedidos: inclui mensagens não lidas do chat. */
export type OrderListItem = Order & { unreadMessages: number }

export type CreateOrderPayload =
  | { productId: string; quantity: string; deliveryMethod: DeliveryMethod; notes?: string }
  | { interestId: string; deliveryMethod: DeliveryMethod; notes?: string }

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING: 'Aguardando o produtor',
  ACCEPTED: 'Aceito',
  REJECTED: 'Recusado',
  READY: 'Pronto',
  COMPLETED: 'Concluído',
  CANCELLED: 'Cancelado',
}

/** Rótulo do botão que leva o pedido a cada status. */
export const ORDER_ACTION_LABELS: Record<OrderStatus, string> = {
  PENDING: '',
  ACCEPTED: 'Aceitar pedido',
  REJECTED: 'Recusar pedido',
  READY: 'Marcar como pronto',
  COMPLETED: 'Recebi o pedido',
  CANCELLED: 'Cancelar pedido',
}

export const DELIVERY_LABELS: Record<DeliveryMethod, string> = {
  DELIVERY: 'Entrega',
  PICKUP: 'Retirada no local',
}

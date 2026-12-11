import type { CreateOrderPayload, OrderDetail, OrderListItem, OrderStatus } from '../types/order'
import type { Page } from '../types/product'
import { httpClient } from './httpClient'

const enc = encodeURIComponent

export const orderService = {
  create: (payload: CreateOrderPayload) => httpClient.post<{ order: OrderDetail }>('/orders', payload),

  list: (status?: OrderStatus) =>
    httpClient.get<Page<OrderListItem>>(`/orders?pageSize=50${status ? `&status=${enc(status)}` : ''}`),

  /** Pedido gerado por uma oferta, se já existir. */
  byInterest: (interestId: string) => httpClient.get<Page<OrderListItem>>(`/orders?interestId=${enc(interestId)}`),

  get: (id: string) => httpClient.get<{ order: OrderDetail }>(`/orders/${enc(id)}`),

  changeStatus: (id: string, status: OrderStatus, note?: string) =>
    httpClient.patch<{ order: OrderDetail }>(`/orders/${enc(id)}/status`, { status, ...(note ? { note } : {}) }),
}

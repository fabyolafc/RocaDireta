import type { DeliveryMethod, Order } from '../types/order'
import type { Product } from '../types/product'

/** O que o formulário de pedido já traz preenchido ao comprar de novo. */
export interface OrderPrefill {
  quantity: string
  deliveryMethod: DeliveryMethod | null
}

/**
 * Link do produto com o pedido anterior preenchido. A quantidade nunca passa do
 * estoque atual, e só é repetida se o produto ainda usa a mesma unidade.
 */
export function buyAgainUrl(order: Order, product: Product): string {
  const params = new URLSearchParams({ repetir: '1', receber: order.deliveryMethod })
  if (product.unit === order.unit) {
    params.set('quantidade', Number(order.quantity) > Number(product.quantity) ? product.quantity : order.quantity)
  }
  return `/produtos/${product.id}?${params.toString()}`
}

/** Lê o link acima; valor inesperado na URL é ignorado (a API valida de novo no envio). */
export function readOrderPrefill(params: URLSearchParams): OrderPrefill | undefined {
  if (params.get('repetir') !== '1') return undefined
  const quantity = params.get('quantidade') ?? ''
  const method = params.get('receber')
  return {
    quantity: /^\d{1,9}(\.\d{1,3})?$/.test(quantity) ? String(Number(quantity)).replace('.', ',') : '',
    deliveryMethod: method === 'PICKUP' || method === 'DELIVERY' ? method : null,
  }
}

import { z } from 'zod'

import { DELIVERY_METHODS, ORDER_STATUSES } from '../types/order.js'
import { decimalString, paginationSchema } from './common.js'

const deliveryMethod = z.enum(DELIVERY_METHODS, { error: 'Escolha entrega ou retirada.' })
const notes = z.string().trim().max(1000, 'Observações longas demais.').optional()

/**
 * Pedido pelo catálogo (productId + quantidade) ou a partir de uma oferta
 * aceita (interestId). Preço e total nunca vêm do cliente: a API calcula.
 */
export const createOrderSchema = z.union([
  z
    .object({
      productId: z.uuid({ error: 'Produto inválido.' }),
      quantity: decimalString({ integerDigits: 9, scale: 3, label: 'a quantidade' }),
      deliveryMethod,
      notes,
    })
    .strict(),
  z
    .object({
      interestId: z.uuid({ error: 'Oferta inválida.' }),
      deliveryMethod,
      notes,
    })
    .strict(),
], { error: 'Informe o produto e a quantidade, ou a oferta aceita.' })

export type CreateOrderInput = z.infer<typeof createOrderSchema>

export const orderListSchema = paginationSchema.extend({
  status: z.enum(ORDER_STATUSES, { error: 'Status inválido.' }).optional(),
  /** Pedido gerado por uma oferta (a tela da demanda usa para "Ver pedido"). */
  interestId: z.uuid({ error: 'Oferta inválida.' }).optional(),
})

export type OrderListInput = z.infer<typeof orderListSchema>

export const updateOrderStatusSchema = z
  .object({
    status: z.enum(ORDER_STATUSES, { error: 'Status inválido.' }),
    note: z.string().trim().max(500, 'Observação longa demais.').optional(),
  })
  .strict()

/** "Não recebi": o comprador pode contar o que aconteceu. */
export const notReceivedSchema = updateOrderStatusSchema.pick({ note: true })

export type NotReceivedInput = z.infer<typeof notReceivedSchema>

export type UpdateOrderStatusInput = z.infer<typeof updateOrderStatusSchema>

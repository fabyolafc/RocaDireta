import { Router } from 'express'

import { authenticate, getAuth, requireRole } from '../middlewares/authenticate.js'
import { idParamSchema } from '../schemas/common.js'
import { createOrderSchema, orderListSchema, updateOrderStatusSchema } from '../schemas/order.js'
import type { OrderService } from '../services/orderService.js'
import type { TokenService } from '../utils/token.js'

export function createOrdersRouter(orders: OrderService, tokens: TokenService): Router {
  const router = Router()
  router.use(authenticate(tokens))

  router.post('/', requireRole('BUYER'), async (req, res) => {
    const input = createOrderSchema.parse(req.body)
    res.status(201).json({ order: await orders.create(getAuth(req), input) })
  })

  // Comprador vê os pedidos que fez; produtor, os que recebeu.
  router.get('/', async (req, res) => {
    res.json(await orders.list(getAuth(req), orderListSchema.parse(req.query)))
  })

  router.get('/:id', async (req, res) => {
    const { id } = idParamSchema.parse(req.params)
    res.json({ order: await orders.get(getAuth(req), id) })
  })

  // Quem pode cada transição é decidido pela máquina de estados (domain/orderRules).
  router.patch('/:id/status', async (req, res) => {
    const { id } = idParamSchema.parse(req.params)
    const input = updateOrderStatusSchema.parse(req.body)
    res.json({ order: await orders.updateStatus(getAuth(req), id, input) })
  })

  return router
}

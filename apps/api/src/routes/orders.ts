import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'

import { authenticate, getAuth, requireRole } from '../middlewares/authenticate.js'
import { idParamSchema } from '../schemas/common.js'
import { sendMessageSchema } from '../schemas/message.js'
import { createOrderSchema, orderListSchema, updateOrderStatusSchema } from '../schemas/order.js'
import type { MessageService } from '../services/messageService.js'
import type { OrderService } from '../services/orderService.js'
import type { TokenService } from '../utils/token.js'

export function createOrdersRouter(orders: OrderService, messages: MessageService, tokens: TokenService): Router {
  const router = Router()
  router.use(authenticate(tokens))

  // Contra spam e scripts: limite de envio por usuário (o token já foi validado).
  const sendLimit = rateLimit({
    windowMs: 60 * 1000,
    limit: 30,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    keyGenerator: (req) => `user:${getAuth(req).userId}`,
    handler: (_req, res) => {
      res.status(429).json({
        error: { code: 'RATE_LIMITED', message: 'Muitas mensagens seguidas. Aguarde um pouco e tente de novo.' },
      })
    },
  })

  // Total de mensagens não lidas (menu). Precisa vir antes de "/:id".
  router.get('/unread', async (req, res) => {
    res.json({ total: await messages.unreadTotal(getAuth(req)) })
  })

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

  // Chat do pedido: só as partes; abrir a conversa marca as recebidas como lidas.
  router.get('/:id/messages', async (req, res) => {
    const { id } = idParamSchema.parse(req.params)
    res.json(await messages.list(getAuth(req), id))
  })

  router.post('/:id/messages', sendLimit, async (req, res) => {
    const { id } = idParamSchema.parse(req.params)
    const { content } = sendMessageSchema.parse(req.body)
    res.status(201).json({ message: await messages.send(getAuth(req), id, content) })
  })

  return router
}

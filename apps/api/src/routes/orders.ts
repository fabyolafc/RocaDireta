import { Router, type RequestHandler } from 'express'

import { authenticate, getAuth, requireRole } from '../middlewares/authenticate.js'
import { idParamSchema } from '../schemas/common.js'
import { messageParamsSchema, sendMessageSchema } from '../schemas/message.js'
import { reviewSchema } from '../schemas/reputation.js'
import { createOrderSchema, notReceivedSchema, orderListSchema, updateOrderStatusSchema } from '../schemas/order.js'
import type { MessageService } from '../services/messageService.js'
import type { OrderService } from '../services/orderService.js'
import type { ReviewService } from '../services/reviewService.js'
import type { TokenService } from '../utils/token.js'

export function createOrdersRouter(
  orders: OrderService,
  messages: MessageService,
  reviews: ReviewService,
  tokens: TokenService,
  sendLimit: RequestHandler,
): Router {
  const router = Router()
  router.use(authenticate(tokens))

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

  // Comprador avisa que o pedido pronto não chegou; o status não muda.
  router.post('/:id/not-received', async (req, res) => {
    const { id } = idParamSchema.parse(req.params)
    const input = notReceivedSchema.parse(req.body ?? {})
    res.json({ order: await orders.reportNotReceived(getAuth(req), id, input) })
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

  // Só o autor muda a própria mensagem; editar conta no limite de envio.
  router.patch('/:id/messages/:messageId', sendLimit, async (req, res) => {
    const { id, messageId } = messageParamsSchema.parse(req.params)
    const { content } = sendMessageSchema.parse(req.body)
    res.json({ message: await messages.edit(getAuth(req), id, messageId, content) })
  })

  router.delete('/:id/messages/:messageId', async (req, res) => {
    const { id, messageId } = messageParamsSchema.parse(req.params)
    res.json({ message: await messages.remove(getAuth(req), id, messageId) })
  })

  // Avaliação do pedido: as duas partes veem; só o comprador cria, edita e exclui.
  router.get('/:id/reviews', async (req, res) => {
    const { id } = idParamSchema.parse(req.params)
    res.json({ reviews: await reviews.forOrder(getAuth(req), id) })
  })

  router.post('/:id/reviews', async (req, res) => {
    const { id } = idParamSchema.parse(req.params)
    const input = reviewSchema.parse(req.body)
    res.status(201).json({ reviews: await reviews.create(getAuth(req), id, input) })
  })

  router.put('/:id/reviews', async (req, res) => {
    const { id } = idParamSchema.parse(req.params)
    const input = reviewSchema.parse(req.body)
    res.json({ reviews: await reviews.update(getAuth(req), id, input) })
  })

  router.delete('/:id/reviews', async (req, res) => {
    const { id } = idParamSchema.parse(req.params)
    res.json({ reviews: await reviews.remove(getAuth(req), id) })
  })

  return router
}

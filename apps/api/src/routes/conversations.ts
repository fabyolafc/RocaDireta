import { Router, type RequestHandler } from 'express'
import { z } from 'zod'

import { authenticate, getAuth, requireRole } from '../middlewares/authenticate.js'
import { idParamSchema, paginationSchema } from '../schemas/common.js'
import { messageParamsSchema, sendMessageSchema } from '../schemas/message.js'
import type { ConversationService } from '../services/conversationService.js'
import type { TokenService } from '../utils/token.js'

const openSchema = z.object({ productId: z.uuid({ error: 'Identificador inválido.' }) }).strict()

/** Conversas sobre produto antes do pedido (dúvidas do comprador ao produtor). */
export function createConversationsRouter(
  conversations: ConversationService,
  tokens: TokenService,
  sendLimit: RequestHandler,
): Router {
  const router = Router()
  router.use(authenticate(tokens))

  // Só comprador abre; o produtor responde nas conversas que recebe.
  router.post('/', requireRole('BUYER'), async (req, res) => {
    const { productId } = openSchema.parse(req.body)
    res.status(201).json({ conversation: await conversations.open(getAuth(req), productId) })
  })

  router.get('/', async (req, res) => {
    const { page, pageSize } = paginationSchema.parse(req.query)
    res.json(await conversations.list(getAuth(req), page, pageSize))
  })

  // Precisa vir antes de "/:id".
  router.get('/unread', async (req, res) => {
    res.json({ total: await conversations.unreadTotal(getAuth(req)) })
  })

  router.get('/:id', async (req, res) => {
    const { id } = idParamSchema.parse(req.params)
    res.json({ conversation: await conversations.get(getAuth(req), id) })
  })

  router.get('/:id/messages', async (req, res) => {
    const { id } = idParamSchema.parse(req.params)
    res.json(await conversations.messages(getAuth(req), id))
  })

  router.post('/:id/messages', sendLimit, async (req, res) => {
    const { id } = idParamSchema.parse(req.params)
    const { content } = sendMessageSchema.parse(req.body)
    res.status(201).json({ message: await conversations.send(getAuth(req), id, content) })
  })

  // Só o autor muda a própria mensagem; editar conta no limite de envio.
  router.patch('/:id/messages/:messageId', sendLimit, async (req, res) => {
    const { id, messageId } = messageParamsSchema.parse(req.params)
    const { content } = sendMessageSchema.parse(req.body)
    res.json({ message: await conversations.editMessage(getAuth(req), id, messageId, content) })
  })

  router.delete('/:id/messages/:messageId', async (req, res) => {
    const { id, messageId } = messageParamsSchema.parse(req.params)
    res.json({ message: await conversations.removeMessage(getAuth(req), id, messageId) })
  })

  return router
}

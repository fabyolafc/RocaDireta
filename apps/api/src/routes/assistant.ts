import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'

import type { Assistant } from '../ai/agent.js'
import { LlmUnavailableError } from '../ai/llm.js'
import { assistantRequestSchema } from '../ai/schemas.js'
import { authenticate, getAuth } from '../middlewares/authenticate.js'
import { AppError } from '../utils/errors.js'
import type { TokenService } from '../utils/token.js'

export function createAssistantRouter(assistant: Assistant | null, tokens: TokenService): Router {
  const router = Router()
  router.use(authenticate(tokens))

  // Cada pergunta custa tokens: limite por usuário (o token já foi validado).
  const perUserLimit = rateLimit({
    windowMs: 60 * 1000,
    limit: 8,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    keyGenerator: (req) => `user:${getAuth(req).userId}`,
    handler: (_req, res) => {
      res.status(429).json({
        error: { code: 'RATE_LIMITED', message: 'Muitas perguntas seguidas. Aguarde um minuto e tente de novo.' },
      })
    },
  })

  router.get('/status', (_req, res) => {
    res.json({ disponivel: assistant !== null })
  })

  router.post('/', perUserLimit, async (req, res) => {
    if (!assistant) {
      throw new AppError(503, 'AI_NOT_CONFIGURED', 'O assistente de IA não está configurado neste ambiente.')
    }
    const { mensagem } = assistantRequestSchema.parse(req.body)
    try {
      res.json(await assistant.ask(getAuth(req), mensagem))
    } catch (error) {
      if (error instanceof LlmUnavailableError) {
        throw new AppError(503, 'AI_UNAVAILABLE', 'O assistente está indisponível agora. Tente de novo em instantes.')
      }
      throw error
    }
  })

  return router
}

import type { RequestHandler } from 'express'
import { rateLimit } from 'express-rate-limit'

import { getAuth } from './authenticate.js'

export const MESSAGES_PER_MINUTE = 30

/**
 * Limite de envio de mensagens por usuário (contra spam e scripts). Uma só
 * instância é usada no chat do pedido e nas conversas sobre produto, para o
 * limite valer no total. Precisa vir depois de authenticate.
 */
export function createMessageRateLimit(): RequestHandler {
  return rateLimit({
    windowMs: 60 * 1000,
    limit: MESSAGES_PER_MINUTE,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    keyGenerator: (req) => `user:${getAuth(req).userId}`,
    handler: (_req, res) => {
      res.status(429).json({
        error: { code: 'RATE_LIMITED', message: 'Muitas mensagens seguidas. Aguarde um pouco e tente de novo.' },
      })
    },
  })
}

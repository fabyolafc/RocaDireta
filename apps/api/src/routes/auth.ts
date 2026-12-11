import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'

import { loginSchema, registerSchema } from '../schemas/auth.js'
import type { AuthService } from '../services/authService.js'

/** Tentativas de cadastro/login por IP a cada 15 minutos. */
export const AUTH_RATE_LIMIT = 20

export function createAuthRouter(auth: AuthService, limit: number = AUTH_RATE_LIMIT): Router {
  const router = Router()

  // Limita tentativas de cadastro/login por IP para dificultar força bruta.
  router.use(
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      handler: (_req, res) => {
        res.status(429).json({
          error: {
            code: 'RATE_LIMITED',
            message: 'Muitas tentativas. Aguarde alguns minutos e tente novamente.',
          },
        })
      },
    }),
  )

  router.post('/register', async (req, res) => {
    const input = registerSchema.parse(req.body)
    const result = await auth.register(input)
    res.status(201).json(result)
  })

  router.post('/login', async (req, res) => {
    const input = loginSchema.parse(req.body)
    const result = await auth.login(input)
    res.status(200).json(result)
  })

  return router
}

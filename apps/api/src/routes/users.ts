import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'

import { authenticate, getAuth } from '../middlewares/authenticate.js'
import { changePasswordSchema, updateMeSchema } from '../schemas/auth.js'
import type { AuthService } from '../services/authService.js'
import type { PasswordService } from '../services/passwordService.js'
import type { TokenService } from '../utils/token.js'

/** Tentativas de troca de senha por usuário a cada 15 minutos (contra adivinhar a senha atual). */
export const CHANGE_PASSWORD_LIMIT = 10

export function createUsersRouter(auth: AuthService, passwords: PasswordService, tokens: TokenService): Router {
  const router = Router()
  const changePasswordLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: CHANGE_PASSWORD_LIMIT,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    keyGenerator: (req) => `user:${getAuth(req).userId}`,
    handler: (_req, res) => {
      res.status(429).json({
        error: { code: 'RATE_LIMITED', message: 'Muitas tentativas. Aguarde alguns minutos e tente novamente.' },
      })
    },
  })

  router.get('/me', authenticate(tokens), async (req, res) => {
    const user = await auth.getMe(getAuth(req).userId)
    res.status(200).json({ user })
  })

  // Só os próprios dados: o id vem do token, nunca da URL ou do corpo.
  router.patch('/me', authenticate(tokens), async (req, res) => {
    const input = updateMeSchema.parse(req.body)
    res.json({ user: await auth.updateMe(getAuth(req).userId, input) })
  })

  router.patch('/me/password', authenticate(tokens), changePasswordLimit, async (req, res) => {
    const { currentPassword, newPassword } = changePasswordSchema.parse(req.body)
    await passwords.changePassword(getAuth(req).userId, currentPassword, newPassword)
    res.status(204).end()
  })

  return router
}

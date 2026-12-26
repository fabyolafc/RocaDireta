import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'

import { forgotPasswordSchema, loginSchema, registerSchema, resetPasswordSchema } from '../schemas/auth.js'
import type { AuthService } from '../services/authService.js'
import type { PasswordService } from '../services/passwordService.js'

const WINDOW_MS = 15 * 60 * 1000

/**
 * Tentativas por IP a cada 15 minutos, contadas separadamente por operação:
 * várias pessoas no mesmo Wi-Fi não gastam o limite umas das outras à toa.
 * No login só contam as que falham, que são as que interessam contra força bruta.
 */
export const AUTH_RATE_LIMITS = { register: 50, login: 20, recovery: 20 } as const

export function createAuthRouter(auth: AuthService, passwords: PasswordService, limitOverride?: number): Router {
  const router = Router()

  const limitByIp = (limit: number, options: { onlyFailures?: boolean } = {}) =>
    rateLimit({
      windowMs: WINDOW_MS,
      limit: limitOverride ?? limit,
      skipSuccessfulRequests: options.onlyFailures ?? false,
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
    })
  // Pedir o link e usar o link são a mesma operação: dividem o limite.
  const recoveryLimit = limitByIp(AUTH_RATE_LIMITS.recovery)

  router.post('/register', limitByIp(AUTH_RATE_LIMITS.register), async (req, res) => {
    const input = registerSchema.parse(req.body)
    const result = await auth.register(input)
    res.status(201).json(result)
  })

  router.post('/login', limitByIp(AUTH_RATE_LIMITS.login, { onlyFailures: true }), async (req, res) => {
    const input = loginSchema.parse(req.body)
    const result = await auth.login(input)
    res.status(200).json(result)
  })

  // Mesma resposta exista ou não a conta: não revela e-mails cadastrados.
  router.post('/forgot-password', recoveryLimit, async (req, res) => {
    const { email } = forgotPasswordSchema.parse(req.body)
    await passwords.requestReset(email)
    res.status(202).json({
      message: 'Se houver uma conta com este e-mail, enviaremos um link para criar uma senha nova.',
    })
  })

  router.post('/reset-password', recoveryLimit, async (req, res) => {
    const { token, password } = resetPasswordSchema.parse(req.body)
    await passwords.resetPassword(token, password)
    res.status(200).json({ message: 'Senha alterada. Entre com a senha nova.' })
  })

  return router
}

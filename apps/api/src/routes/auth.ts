import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'

import { forgotPasswordSchema, loginSchema, registerSchema, resetPasswordSchema } from '../schemas/auth.js'
import type { AuthService } from '../services/authService.js'
import type { PasswordService } from '../services/passwordService.js'

/** Tentativas de cadastro/login/recuperação por IP a cada 15 minutos. */
export const AUTH_RATE_LIMIT = 20

export function createAuthRouter(auth: AuthService, passwords: PasswordService, limit: number = AUTH_RATE_LIMIT): Router {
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

  // Mesma resposta exista ou não a conta: não revela e-mails cadastrados.
  router.post('/forgot-password', async (req, res) => {
    const { email } = forgotPasswordSchema.parse(req.body)
    await passwords.requestReset(email)
    res.status(202).json({
      message: 'Se houver uma conta com este e-mail, enviaremos um link para criar uma senha nova.',
    })
  })

  router.post('/reset-password', async (req, res) => {
    const { token, password } = resetPasswordSchema.parse(req.body)
    await passwords.resetPassword(token, password)
    res.status(200).json({ message: 'Senha alterada. Entre com a senha nova.' })
  })

  return router
}

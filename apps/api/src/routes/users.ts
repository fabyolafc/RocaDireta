import express, { Router } from 'express'
import { z } from 'zod'

import { MAX_IMAGE_BYTES } from '../domain/imageFiles.js'
import { rateLimit } from 'express-rate-limit'

import { authenticate, getAuth } from '../middlewares/authenticate.js'
import { changePasswordSchema, deleteAccountSchema, updateMeSchema } from '../schemas/auth.js'
import type { AccountService } from '../services/accountService.js'
import type { AuthService } from '../services/authService.js'
import type { PasswordService } from '../services/passwordService.js'
import type { TokenService } from '../utils/token.js'

/** Tentativas de troca de senha por usuário a cada 15 minutos (contra adivinhar a senha atual). */
export const CHANGE_PASSWORD_LIMIT = 10

export function createUsersRouter(
  auth: AuthService,
  passwords: PasswordService,
  accounts: AccountService,
  tokens: TokenService,
): Router {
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

  // Foto de perfil: o corpo é o próprio arquivo (Content-Type image/*), até 2 MB.
  router.put(
    '/me/avatar',
    authenticate(tokens),
    express.raw({ type: 'image/*', limit: MAX_IMAGE_BYTES }),
    async (req, res) => {
      const body: unknown = req.body
      if (!Buffer.isBuffer(body) || body.length === 0) {
        const message = 'Envie uma foto em JPEG, PNG ou WebP.'
        res.status(400).json({ error: { code: 'VALIDATION_ERROR', message, details: [{ path: 'image', message }] } })
        return
      }
      res.json({ user: await auth.setAvatar(getAuth(req).userId, new Uint8Array(body)) })
    },
  )

  router.delete('/me/avatar', authenticate(tokens), async (req, res) => {
    res.json({ user: await auth.removeAvatar(getAuth(req).userId) })
  })

  router.patch('/me/password', authenticate(tokens), changePasswordLimit, async (req, res) => {
    const { currentPassword, newPassword } = changePasswordSchema.parse(req.body)
    await passwords.changePassword(getAuth(req).userId, currentPassword, newPassword)
    res.status(204).end()
  })

  // Cópia dos próprios dados (LGPD: acesso e portabilidade), em JSON para baixar.
  router.get('/me/export', authenticate(tokens), async (req, res) => {
    const data = await accounts.exportData(getAuth(req).userId)
    res.set({
      'Content-Disposition': 'attachment; filename="meus-dados-rocadireta.json"',
      'Cache-Control': 'no-store',
    })
    res.json(data)
  })

  // Excluir a própria conta: pede a senha; o mesmo limite da troca de senha.
  router.delete('/me', authenticate(tokens), changePasswordLimit, async (req, res) => {
    const { password } = deleteAccountSchema.parse(req.body)
    await accounts.deleteAccount(getAuth(req).userId, password)
    res.status(204).end()
  })

  return router
}

const avatarParamsSchema = z.object({ id: z.uuid({ error: 'Identificador inválido.' }) })

/** Arquivos das fotos de perfil, públicos e imutáveis (cada envio gera um id novo). */
export function createAvatarsRouter(auth: AuthService): Router {
  const router = Router()

  router.get('/:id', async (req, res) => {
    const { id } = avatarParamsSchema.parse(req.params)
    const avatar = await auth.getAvatar(id)
    res.set({
      'Content-Type': avatar.mimeType,
      'Cache-Control': 'public, max-age=31536000, immutable',
      // O frontend roda em outra origem; o helmet bloquearia o <img> por padrão.
      'Cross-Origin-Resource-Policy': 'cross-origin',
      'Content-Security-Policy': "default-src 'none'",
    })
    res.send(Buffer.from(avatar.data))
  })

  return router
}

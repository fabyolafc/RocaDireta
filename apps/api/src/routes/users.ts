import { Router } from 'express'

import { authenticate, getAuth } from '../middlewares/authenticate.js'
import { updateMeSchema } from '../schemas/auth.js'
import type { AuthService } from '../services/authService.js'
import type { TokenService } from '../utils/token.js'

export function createUsersRouter(auth: AuthService, tokens: TokenService): Router {
  const router = Router()

  router.get('/me', authenticate(tokens), async (req, res) => {
    const user = await auth.getMe(getAuth(req).userId)
    res.status(200).json({ user })
  })

  // Só os próprios dados: o id vem do token, nunca da URL ou do corpo.
  router.patch('/me', authenticate(tokens), async (req, res) => {
    const input = updateMeSchema.parse(req.body)
    res.json({ user: await auth.updateMe(getAuth(req).userId, input) })
  })

  return router
}

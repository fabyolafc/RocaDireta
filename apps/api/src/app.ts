import cors from 'cors'
import express, { type Express } from 'express'
import helmet from 'helmet'

import { errorHandler, notFoundHandler } from './middlewares/errorHandler.js'
import type { UserRepository } from './repositories/userRepository.js'
import { createAuthRouter } from './routes/auth.js'
import { healthRouter } from './routes/health.js'
import { createUsersRouter } from './routes/users.js'
import { createAuthService } from './services/authService.js'
import type { TokenService } from './utils/token.js'

export interface AppDeps {
  webOrigin: string
  users: UserRepository
  tokens: TokenService
}

/**
 * Monta o app Express. As dependências chegam por parâmetro para que os
 * testes usem repositórios em memória, sem tocar no banco real.
 */
export function createApp({ webOrigin, users, tokens }: AppDeps): Express {
  const app = express()
  const authService = createAuthService(users, tokens)

  app.disable('x-powered-by')
  app.use(helmet())
  app.use(cors({ origin: webOrigin }))
  app.use(express.json({ limit: '100kb' }))

  app.use(healthRouter)
  app.use('/auth', createAuthRouter(authService))
  app.use('/users', createUsersRouter(authService, tokens))

  app.use(notFoundHandler)
  app.use(errorHandler)

  return app
}

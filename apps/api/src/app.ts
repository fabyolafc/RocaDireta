import cors from 'cors'
import express, { type Express } from 'express'
import helmet from 'helmet'

import { errorHandler, notFoundHandler } from './middlewares/errorHandler.js'
import type { ProductRepository } from './repositories/productRepository.js'
import type { UserRepository } from './repositories/userRepository.js'
import { createAuthRouter } from './routes/auth.js'
import { healthRouter } from './routes/health.js'
import { createCategoriesRouter, createProductsRouter } from './routes/products.js'
import { createUsersRouter } from './routes/users.js'
import { createAuthService } from './services/authService.js'
import { createProductService } from './services/productService.js'
import type { TokenService } from './utils/token.js'

export interface AppDeps {
  webOrigin: string
  users: UserRepository
  products: ProductRepository
  tokens: TokenService
}

/**
 * Monta o app Express. As dependências chegam por parâmetro para que os
 * testes usem repositórios em memória, sem tocar no banco real.
 */
export function createApp({ webOrigin, users, products, tokens }: AppDeps): Express {
  const app = express()
  const authService = createAuthService(users, tokens)
  const productService = createProductService(products)

  app.disable('x-powered-by')
  app.use(helmet())
  app.use(cors({ origin: webOrigin }))
  app.use(express.json({ limit: '100kb' }))

  app.use(healthRouter)
  app.use('/auth', createAuthRouter(authService))
  app.use('/users', createUsersRouter(authService, tokens))
  app.use('/categories', createCategoriesRouter(productService))
  app.use('/products', createProductsRouter(productService, tokens))

  app.use(notFoundHandler)
  app.use(errorHandler)

  return app
}

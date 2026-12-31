import cors from 'cors'
import express, { type Express } from 'express'
import helmet from 'helmet'

import { createAssistant, type AgentLogger } from './ai/agent.js'
import type { LlmClient } from './ai/llm.js'
import { loadAssistantPrompt } from './ai/prompt.js'
import { ASSISTANT_TOOLS } from './ai/tools.js'
import { errorHandler, notFoundHandler } from './middlewares/errorHandler.js'
import { createMessageRateLimit } from './middlewares/messageRateLimit.js'
import type { ConversationRepository } from './repositories/conversationRepository.js'
import type { DemandRepository } from './repositories/demandRepository.js'
import type { FavoriteRepository } from './repositories/favoriteRepository.js'
import type { MessageRepository } from './repositories/messageRepository.js'
import type { OrderRepository } from './repositories/orderRepository.js'
import type { ProductRepository } from './repositories/productRepository.js'
import type { ReviewRepository } from './repositories/reviewRepository.js'
import type { Mailer } from './mail/mailer.js'
import type { PasswordRepository } from './repositories/passwordRepository.js'
import type { UserRepository } from './repositories/userRepository.js'
import { createAssistantRouter } from './routes/assistant.js'
import { createAuthRouter } from './routes/auth.js'
import { createConversationsRouter } from './routes/conversations.js'
import { createDemandsRouter, createInterestsRouter } from './routes/demands.js'
import { createDocsRouter } from './routes/docs.js'
import { createHealthRouter } from './routes/health.js'
import { createLocationsRouter } from './routes/locations.js'
import { createOrdersRouter } from './routes/orders.js'
import { createFavoritesRouter, createProducersRouter } from './routes/producers.js'
import { createCategoriesRouter, createImagesRouter, createProductsRouter } from './routes/products.js'
import { createAvatarsRouter, createUsersRouter } from './routes/users.js'
import { createAuthService } from './services/authService.js'
import { createConversationService } from './services/conversationService.js'
import { createDemandService } from './services/demandService.js'
import { createMessageService } from './services/messageService.js'
import { createOrderService } from './services/orderService.js'
import { createPasswordService, type PasswordServiceDeps } from './services/passwordService.js'
import type { AccountRepository } from './repositories/accountRepository.js'
import { createAccountService } from './services/accountService.js'
import { createProducerService } from './services/producerService.js'
import { createReviewService } from './services/reviewService.js'
import { createProductService } from './services/productService.js'
import { todayIso } from './utils/date.js'
import { withActiveUser } from './utils/activeSessions.js'
import type { TokenService } from './utils/token.js'

export interface AppDeps {
  webOrigin: string
  users: UserRepository
  products: ProductRepository
  demands: DemandRepository
  orders: OrderRepository
  messages: MessageRepository
  conversations: ConversationRepository
  reviews: ReviewRepository
  favorites: FavoriteRepository
  /** Exportação e exclusão da própria conta (LGPD). */
  accounts: AccountRepository
  /** Consulta mínima ao banco (`GET /health/db`); rejeita se ele não responder. */
  checkDatabase: () => Promise<void>
  tokens: TokenService
  passwords: PasswordRepository
  /** Envio de e-mail (redefinição de senha). null: recuperação indisponível (503). */
  mailer: Mailer | null
  /** Só os testes mudam: para esperar o envio feito em segundo plano. */
  runInBackground?: PasswordServiceDeps['runInBackground']
  /** Relógio (instante) para validade dos links de redefinição; injetável nos testes. */
  now?: () => Date
  /** Relógio injetável (AAAA-MM-DD em Brasília) para testes de prazo. */
  today?: () => string
  /** LLM do assistente. Ausente/null: assistente desligado (503), resto da API normal. */
  llm?: LlmClient | null
  aiLogger?: AgentLogger
  /** Só o servidor de testes e2e muda: ele cria muitas contas do mesmo IP. */
  authRateLimit?: number
  /**
   * Quantos proxies confiáveis ficam na frente da API (Render: 1). Sem isso,
   * atrás de um proxy todo mundo teria o IP dele, e o limite por IP do
   * /auth valeria para todos os usuários juntos. 0 = não confia em nenhum.
   */
  trustProxy?: number
}

/**
 * Monta o app Express. As dependências chegam por parâmetro para que os
 * testes usem repositórios em memória, sem tocar no banco real.
 */
export function createApp({
  webOrigin,
  users,
  products,
  demands,
  orders,
  messages,
  conversations,
  reviews,
  favorites,
  accounts,
  checkDatabase,
  tokens: rawTokens,
  passwords,
  mailer,
  runInBackground,
  now,
  today = todayIso,
  llm = null,
  aiLogger,
  authRateLimit,
  trustProxy = 0,
}: AppDeps): Express {
  const app = express()
  if (trustProxy > 0) app.set('trust proxy', trustProxy)
  // Token de conta excluída deixa de valer na hora, não só quando expirar.
  const tokens = withActiveUser(rawTokens, users)
  const authService = createAuthService(users, tokens)
  const passwordService = createPasswordService({ users, passwords, mailer, webOrigin, runInBackground, now })
  const productService = createProductService(products)
  const demandService = createDemandService(demands, products, today)
  const orderService = createOrderService(orders, products, demands, messages, now)
  const messageService = createMessageService(orders, messages)
  const conversationService = createConversationService(conversations, products, messages)
  const reviewService = createReviewService(orders, reviews)
  const producerService = createProducerService(products, reviews, favorites)
  // Um limite de envio para os dois chats: alternar entre eles não dobra o limite.
  const messageSendLimit = createMessageRateLimit()
  const assistant = llm
    ? createAssistant({
        llm,
        tools: ASSISTANT_TOOLS,
        prompt: loadAssistantPrompt(),
        products: productService,
        demands: demandService,
        users,
        today,
        logger: aiLogger,
      })
    : null

  app.disable('x-powered-by')
  app.use(helmet())
  app.use(cors({ origin: webOrigin }))
  app.use(express.json({ limit: '100kb' }))

  app.use(createHealthRouter(checkDatabase))
  app.use(createDocsRouter(webOrigin))
  app.use('/auth', createAuthRouter(authService, passwordService, authRateLimit))
  const accountService = createAccountService({ accounts, passwords, now })
  app.use('/users', createUsersRouter(authService, passwordService, accountService, tokens))
  app.use('/locations', createLocationsRouter())
  app.use('/categories', createCategoriesRouter(productService))
  app.use('/products', createProductsRouter(productService, tokens))
  app.use('/images', createImagesRouter(productService))
  app.use('/avatars', createAvatarsRouter(authService))
  app.use('/demands', createDemandsRouter(demandService, tokens))
  app.use('/interests', createInterestsRouter(demandService, tokens))
  app.use('/orders', createOrdersRouter(orderService, messageService, reviewService, tokens, messageSendLimit))
  app.use('/producers', createProducersRouter(producerService, tokens))
  app.use('/favorites', createFavoritesRouter(producerService, tokens))
  app.use('/conversations', createConversationsRouter(conversationService, tokens, messageSendLimit))
  app.use('/assistant', createAssistantRouter(assistant, tokens))

  app.use(notFoundHandler)
  app.use(errorHandler)

  return app
}

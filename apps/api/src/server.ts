import { AI_DISABLED_MESSAGE, createLlmFromConfig } from './ai/provider.js'
import { createApp } from './app.js'
import { createPrismaClient } from './lib/prisma.js'
import { createPrismaDemandRepository } from './repositories/demandRepository.js'
import { createPrismaConversationRepository } from './repositories/conversationRepository.js'
import { createPrismaMessageRepository } from './repositories/messageRepository.js'
import { createPrismaOrderRepository } from './repositories/orderRepository.js'
import { createPrismaProductRepository } from './repositories/productRepository.js'
import { createPrismaUserRepository } from './repositories/userRepository.js'
import { env } from './utils/env.js'
import { createTokenService } from './utils/token.js'

const prisma = createPrismaClient(env.DATABASE_URL)

// O assistente só liga com provedor, modelo e chave configurados.
const llm = createLlmFromConfig({
  provider: env.AI_PROVIDER,
  model: env.AI_MODEL,
  apiKey: env.AI_API_KEY,
  timeoutMs: env.AI_TIMEOUT_MS,
  effort: env.AI_EFFORT,
})

const app = createApp({
  webOrigin: env.WEB_ORIGIN,
  users: createPrismaUserRepository(prisma),
  products: createPrismaProductRepository(prisma),
  demands: createPrismaDemandRepository(prisma),
  orders: createPrismaOrderRepository(prisma),
  messages: createPrismaMessageRepository(prisma),
  conversations: createPrismaConversationRepository(prisma),
  tokens: createTokenService(env.JWT_SECRET, env.JWT_EXPIRES_IN),
  llm,
})

const server = app.listen(env.PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`API do RoçaDireta rodando na porta ${env.PORT} (${env.NODE_ENV})`)
  // eslint-disable-next-line no-console
  console.log(
    llm
      ? `Assistente de IA ativo (${env.AI_PROVIDER}, modelo ${env.AI_MODEL}).`
      : AI_DISABLED_MESSAGE,
  )
})

async function shutdown(): Promise<void> {
  server.close()
  await prisma.$disconnect()
  process.exit(0)
}

process.on('SIGINT', () => void shutdown())
process.on('SIGTERM', () => void shutdown())

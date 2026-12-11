import { createApp } from './app.js'
import { createPrismaClient } from './lib/prisma.js'
import { createPrismaDemandRepository } from './repositories/demandRepository.js'
import { createPrismaProductRepository } from './repositories/productRepository.js'
import { createPrismaUserRepository } from './repositories/userRepository.js'
import { env } from './utils/env.js'
import { createTokenService } from './utils/token.js'

const prisma = createPrismaClient(env.DATABASE_URL)

const app = createApp({
  webOrigin: env.WEB_ORIGIN,
  users: createPrismaUserRepository(prisma),
  products: createPrismaProductRepository(prisma),
  demands: createPrismaDemandRepository(prisma),
  tokens: createTokenService(env.JWT_SECRET, env.JWT_EXPIRES_IN),
})

const server = app.listen(env.PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`API do RoçaDireta rodando na porta ${env.PORT} (${env.NODE_ENV})`)
})

async function shutdown(): Promise<void> {
  server.close()
  await prisma.$disconnect()
  process.exit(0)
}

process.on('SIGINT', () => void shutdown())
process.on('SIGTERM', () => void shutdown())

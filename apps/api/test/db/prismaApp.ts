import { randomUUID } from 'node:crypto'

import request from 'supertest'

import { createApp } from '../../src/app.js'
import { createPrismaClient } from '../../src/lib/prisma.js'
import { createPrismaAccountRepository } from '../../src/repositories/accountRepository.js'
import { createPrismaConversationRepository } from '../../src/repositories/conversationRepository.js'
import { createPrismaDemandRepository } from '../../src/repositories/demandRepository.js'
import { createPrismaFavoriteRepository } from '../../src/repositories/favoriteRepository.js'
import { createPrismaMessageRepository } from '../../src/repositories/messageRepository.js'
import { createPrismaOrderRepository } from '../../src/repositories/orderRepository.js'
import { createPrismaPasswordRepository } from '../../src/repositories/passwordRepository.js'
import { createPrismaProductRepository } from '../../src/repositories/productRepository.js'
import { createPrismaReviewRepository } from '../../src/repositories/reviewRepository.js'
import { createPrismaUserRepository } from '../../src/repositories/userRepository.js'
import { createTokenService } from '../../src/utils/token.js'
import { TEST_SECRET, validBuyer, validProducer } from '../helpers.js'

/** Só aceita banco local: estes testes gravam dados e nunca podem ir para um banco hospedado. */
function testDatabaseUrl(): string {
  const url = process.env.TEST_DATABASE_URL
  if (!url) throw new Error('Defina TEST_DATABASE_URL com um PostgreSQL local de testes.')
  if (!['localhost', '127.0.0.1'].includes(new URL(url).hostname)) {
    throw new Error('TEST_DATABASE_URL precisa apontar para localhost.')
  }
  return url
}

/** O app real com os repositórios Prisma: mesmas rotas e regras de produção. */
export function buildPrismaApp() {
  const prisma = createPrismaClient(testDatabaseUrl())
  const app = createApp({
    webOrigin: 'http://localhost:5173',
    users: createPrismaUserRepository(prisma),
    products: createPrismaProductRepository(prisma),
    demands: createPrismaDemandRepository(prisma),
    orders: createPrismaOrderRepository(prisma),
    messages: createPrismaMessageRepository(prisma),
    conversations: createPrismaConversationRepository(prisma),
    reviews: createPrismaReviewRepository(prisma),
    favorites: createPrismaFavoriteRepository(prisma),
    accounts: createPrismaAccountRepository(prisma),
    checkDatabase: async () => {
      await prisma.$queryRaw`SELECT 1`
    },
    tokens: createTokenService(TEST_SECRET, '15m'),
    passwords: createPrismaPasswordRepository(prisma),
    mailer: null,
    authRateLimit: 1000,
  })

  // Cada teste cria as próprias contas: não depende de banco vazio nem apaga nada.
  const register = async (base: typeof validBuyer | typeof validProducer): Promise<string> => {
    const res = await request(app)
      .post('/auth/register')
      .send({ ...base, email: `${randomUUID()}@db.test` })
    if (res.status !== 201) throw new Error(`cadastro → ${res.status}: ${JSON.stringify(res.body)}`)
    return res.body.token as string
  }
  const as = (token: string) => ({ Authorization: `Bearer ${token}` })

  return {
    app,
    prisma,
    as,
    newBuyer: () => register(validBuyer),
    newProducer: () => register(validProducer),
    async newProduct(token: string, quantity: string): Promise<string> {
      const { body } = await request(app).get('/categories')
      const category = (body.items as { id: string; slug: string }[]).find((c) => c.slug === 'hortalicas')
      const res = await request(app).post('/products').set(as(token)).send({
        name: 'Tomate italiano',
        categoryId: category?.id,
        quantity,
        unit: 'KG',
        price: '6.50',
        deliveryAvailable: true,
        pickupAvailable: true,
      })
      if (res.status !== 201) throw new Error(`produto → ${res.status}: ${JSON.stringify(res.body)}`)
      return res.body.product.id as string
    },
  }
}

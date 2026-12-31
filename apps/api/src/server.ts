import { AI_DISABLED_MESSAGE, createLlmFromConfig } from './ai/provider.js'
import { createApp } from './app.js'
import { createBrevoMailer } from './mail/brevoMailer.js'
import { createConsoleMailer, createSmtpMailer, type Mailer } from './mail/mailer.js'
import { createPrismaClient } from './lib/prisma.js'
import { createPrismaDemandRepository } from './repositories/demandRepository.js'
import { createPrismaAccountRepository } from './repositories/accountRepository.js'
import { createPrismaFavoriteRepository } from './repositories/favoriteRepository.js'
import { createPrismaConversationRepository } from './repositories/conversationRepository.js'
import { createPrismaMessageRepository } from './repositories/messageRepository.js'
import { createPrismaOrderRepository } from './repositories/orderRepository.js'
import { createPrismaPasswordRepository } from './repositories/passwordRepository.js'
import { createPrismaProductRepository } from './repositories/productRepository.js'
import { createPrismaReviewRepository } from './repositories/reviewRepository.js'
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

// E-mail: Brevo (API HTTP) tem prioridade; depois SMTP. Sem nenhum, só em
// desenvolvimento o e-mail vai para o terminal. Em produção sem nenhum, a
// recuperação de senha responde 503.
function createMailer(): Mailer | null {
  if (env.BREVO_API_KEY && env.MAIL_FROM) {
    return createBrevoMailer({ apiKey: env.BREVO_API_KEY, from: env.MAIL_FROM })
  }
  if (env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASSWORD && env.MAIL_FROM) {
    return createSmtpMailer({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      user: env.SMTP_USER,
      password: env.SMTP_PASSWORD,
      from: env.MAIL_FROM,
    })
  }
  return env.NODE_ENV === 'development' ? createConsoleMailer() : null
}
const mailer = createMailer()

const app = createApp({
  webOrigin: env.WEB_ORIGIN,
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
  tokens: createTokenService(env.JWT_SECRET, env.JWT_EXPIRES_IN),
  passwords: createPrismaPasswordRepository(prisma),
  mailer,
  llm,
  trustProxy: env.TRUST_PROXY,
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
  // eslint-disable-next-line no-console
  console.log(
    env.BREVO_API_KEY
      ? 'E-mail via API HTTP do Brevo.'
      : env.SMTP_HOST
      ? `E-mail via SMTP (${env.SMTP_HOST}).`
      : mailer
        ? 'E-mail não configurado: links de redefinição de senha aparecem neste terminal (só em desenvolvimento).'
        : 'E-mail não configurado: recuperação de senha indisponível.',
  )
  if (env.NODE_ENV === 'production' && env.TRUST_PROXY === 0) {
    // eslint-disable-next-line no-console
    console.warn(
      'TRUST_PROXY=0 em produção: atrás de um proxy (Render), o limite de tentativas por IP vale para todos juntos. Use TRUST_PROXY=1.',
    )
  }
})

async function shutdown(): Promise<void> {
  server.close()
  await prisma.$disconnect()
  process.exit(0)
}

process.on('SIGINT', () => void shutdown())
process.on('SIGTERM', () => void shutdown())

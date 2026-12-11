import type { MailMessage, Mailer } from '../src/mail/mailer.js'
import type { PasswordRepository } from '../src/repositories/passwordRepository.js'
import type { createInMemoryUserRepository } from './helpers.js'

interface StoredToken {
  userId: string
  tokenHash: string
  expiresAt: Date
  usedAt: Date | null
  createdAt: Date
}

/** Mesmo contrato do repositório Prisma, em memória (mesmas condições de uso do token). */
export function createInMemoryPasswordRepository(
  users: ReturnType<typeof createInMemoryUserRepository>,
): PasswordRepository & { tokens(): StoredToken[] } {
  const tokens: StoredToken[] = []
  const invalidate = (userId: string, now: Date) => {
    for (const t of tokens) if (t.userId === userId && t.usedAt === null) t.usedAt = now
  }

  return {
    tokens: () => tokens,

    async findPasswordHash(userId) {
      return users.all().find((u) => u.id === userId)?.passwordHash ?? null
    },

    async lastResetRequestAt(userId) {
      const mine = tokens.filter((t) => t.userId === userId)
      return mine.length ? new Date(Math.max(...mine.map((t) => t.createdAt.getTime()))) : null
    },

    async createResetToken({ userId, tokenHash, expiresAt, now }) {
      invalidate(userId, now)
      tokens.push({ userId, tokenHash, expiresAt, usedAt: null, createdAt: now })
    },

    async consumeResetToken({ tokenHash, passwordHash, now }) {
      const token = tokens.find((t) => t.tokenHash === tokenHash && t.usedAt === null && t.expiresAt > now)
      if (!token) return null
      token.usedAt = now
      users.setPasswordHash(token.userId, passwordHash)
      invalidate(token.userId, now)
      return token.userId
    },

    async changePassword({ userId, passwordHash, now }) {
      users.setPasswordHash(userId, passwordHash)
      invalidate(userId, now)
    },
  }
}

/** Mailer de teste: guarda as mensagens em vez de enviar. */
export function createMemoryMailer(): Mailer & { sent: MailMessage[] } {
  const sent: MailMessage[] = []
  return {
    sent,
    async send(message) {
      sent.push(message)
    },
  }
}

/** Executor de segundo plano dos testes: guarda as tarefas para o teste esperar. */
export function createBackgroundQueue() {
  const pending: Promise<void>[] = []
  return {
    run: (task: () => Promise<void>) => {
      pending.push(task())
    },
    flush: async () => {
      await Promise.all(pending.splice(0))
    },
  }
}

import type { PrismaClient } from '@prisma/client'

/**
 * Persistência de senha e de pedidos de redefinição. Os tokens chegam aqui
 * já como hash (SHA-256): o token em si nunca é gravado.
 */
export interface PasswordRepository {
  findPasswordHash(userId: string): Promise<string | null>
  /** Quando foi o último pedido de redefinição do usuário (para limitar e-mails). */
  lastResetRequestAt(userId: string): Promise<Date | null>
  /** Grava um token novo e invalida os anteriores ainda não usados, numa transação. */
  createResetToken(data: { userId: string; tokenHash: string; expiresAt: Date; now: Date }): Promise<void>
  /**
   * Usa o token (se existir, não tiver sido usado e não tiver vencido), troca
   * a senha e invalida os outros tokens do usuário, tudo numa transação.
   * O "uso" é um update condicional: dois pedidos simultâneos com o mesmo
   * token não conseguem trocar a senha duas vezes. Devolve o id do usuário
   * ou null se o token não vale.
   */
  consumeResetToken(data: { tokenHash: string; passwordHash: string; now: Date }): Promise<string | null>
  /** Troca a senha de um usuário logado e invalida os tokens de redefinição pendentes. */
  changePassword(data: { userId: string; passwordHash: string; now: Date }): Promise<void>
}

export function createPrismaPasswordRepository(prisma: PrismaClient): PasswordRepository {
  return {
    async findPasswordHash(userId) {
      const user = await prisma.user.findUnique({ where: { id: userId }, select: { passwordHash: true } })
      return user?.passwordHash ?? null
    },

    async lastResetRequestAt(userId) {
      const last = await prisma.passwordResetToken.findFirst({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        select: { createdAt: true },
      })
      return last?.createdAt ?? null
    },

    async createResetToken({ userId, tokenHash, expiresAt, now }) {
      await prisma.$transaction([
        prisma.passwordResetToken.updateMany({ where: { userId, usedAt: null }, data: { usedAt: now } }),
        prisma.passwordResetToken.create({ data: { userId, tokenHash, expiresAt } }),
      ])
    },

    async consumeResetToken({ tokenHash, passwordHash, now }) {
      return prisma.$transaction(async (tx) => {
        const claimed = await tx.passwordResetToken.updateMany({
          where: { tokenHash, usedAt: null, expiresAt: { gt: now } },
          data: { usedAt: now },
        })
        if (claimed.count !== 1) return null

        const token = await tx.passwordResetToken.findUnique({ where: { tokenHash }, select: { userId: true } })
        if (!token) return null

        await tx.user.update({ where: { id: token.userId }, data: { passwordHash } })
        await tx.passwordResetToken.updateMany({
          where: { userId: token.userId, usedAt: null },
          data: { usedAt: now },
        })
        return token.userId
      })
    },

    async changePassword({ userId, passwordHash, now }) {
      await prisma.$transaction([
        prisma.user.update({ where: { id: userId }, data: { passwordHash } }),
        prisma.passwordResetToken.updateMany({ where: { userId, usedAt: null }, data: { usedAt: now } }),
      ])
    },
  }
}

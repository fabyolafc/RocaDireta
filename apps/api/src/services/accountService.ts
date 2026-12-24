import type { AccountRepository } from '../repositories/accountRepository.js'
import type { PasswordRepository } from '../repositories/passwordRepository.js'
import type { AccountExport } from '../types/account.js'
import { conflict, fieldError, notFound } from '../utils/errors.js'
import { verifyPassword } from '../utils/password.js'

export const WRONG_PASSWORD_MESSAGE = 'Senha incorreta.'

export function openOrdersMessage(count: number): string {
  const pedidos = count === 1 ? '1 pedido em andamento' : `${count} pedidos em andamento`
  return `Você tem ${pedidos}. Conclua ou cancele antes de excluir a conta, porque a outra parte depende dele.`
}

/** Direitos da LGPD pela própria conta: cópia dos dados e exclusão. */
export function createAccountService({
  accounts,
  passwords,
  now = () => new Date(),
}: {
  accounts: AccountRepository
  passwords: Pick<PasswordRepository, 'findPasswordHash'>
  now?: () => Date
}) {
  return {
    async exportData(userId: string): Promise<AccountExport> {
      const data = await accounts.exportData(userId, now())
      if (!data) throw notFound('Usuário não encontrado.')
      return data
    },

    /**
     * Exclui a conta: confere a senha, recusa se houver pedido em andamento e
     * apaga ou troca os dados pessoais. O registro fica, anônimo, para manter
     * o histórico de pedidos e avaliações da outra parte.
     */
    async deleteAccount(userId: string, password: string): Promise<void> {
      const stored = await passwords.findPasswordHash(userId)
      if (!stored) throw notFound('Usuário não encontrado.')
      if (!(await verifyPassword(password, stored))) throw fieldError('password', WRONG_PASSWORD_MESSAGE)

      const open = await accounts.countOpenOrders(userId)
      if (open > 0) throw conflict(openOrdersMessage(open))

      await accounts.anonymize(userId, now())
    },
  }
}

export type AccountService = ReturnType<typeof createAccountService>

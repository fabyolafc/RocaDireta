import { createHash, randomBytes } from 'node:crypto'

import type { Mailer } from '../mail/mailer.js'
import type { PasswordRepository } from '../repositories/passwordRepository.js'
import type { UserRepository } from '../repositories/userRepository.js'
import { AppError, notFound } from '../utils/errors.js'
import { hashPassword, verifyPassword } from '../utils/password.js'

/** Validade do link de redefinição. */
export const RESET_TOKEN_TTL_MS = 30 * 60 * 1000
/** Intervalo mínimo entre dois e-mails de redefinição para a mesma conta. */
export const RESET_EMAIL_COOLDOWN_MS = 60 * 1000

export const INVALID_RESET_TOKEN_MESSAGE = 'Este link é inválido ou expirou. Peça um novo link de redefinição.'

export function hashResetToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

/** Token de 32 bytes aleatórios em base64url (43 caracteres). */
export function generateResetToken(): string {
  return randomBytes(32).toString('base64url')
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
}

export function buildResetEmail(name: string, link: string) {
  const firstName = name.trim().split(/\s+/)[0] ?? ''
  const subject = 'Redefinição de senha — RoçaDireta'
  const text = [
    `Olá, ${firstName}!`,
    '',
    'Recebemos um pedido para redefinir a senha da sua conta no RoçaDireta.',
    'Para criar uma senha nova, abra o link abaixo (ele vale por 30 minutos e só pode ser usado uma vez):',
    '',
    link,
    '',
    'Se não foi você que pediu, ignore este e-mail: sua senha continua a mesma.',
    '',
    'RoçaDireta — do produtor para quem compra.',
  ].join('\n')
  const html = `<!doctype html>
<html lang="pt-BR"><body style="margin:0;background:#faf8f2;font-family:Arial,Helvetica,sans-serif;color:#292524">
  <div style="max-width:520px;margin:0 auto;padding:32px 24px">
    <p style="font-size:20px;font-weight:bold;color:#14532d;margin:0 0 24px">RoçaDireta</p>
    <p>Olá, ${escapeHtml(firstName)}!</p>
    <p>Recebemos um pedido para redefinir a senha da sua conta no RoçaDireta.</p>
    <p style="margin:28px 0">
      <a href="${escapeHtml(link)}" style="background:#166534;color:#ffffff;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:bold">Criar senha nova</a>
    </p>
    <p style="font-size:14px;color:#57534e">O link vale por 30 minutos e só pode ser usado uma vez.</p>
    <p style="font-size:14px;color:#57534e">Se não foi você que pediu, ignore este e-mail: sua senha continua a mesma.</p>
  </div>
</body></html>`
  return { subject, text, html }
}

export interface PasswordServiceDeps {
  users: UserRepository
  passwords: PasswordRepository
  /** null: envio de e-mail não configurado (a recuperação responde 503). */
  mailer: Mailer | null
  /** Origem do site, para montar o link (ex.: http://localhost:5173). */
  webOrigin: string
  now?: () => Date
  /**
   * Executa o envio sem segurar a resposta HTTP: assim o tempo de resposta não
   * revela se o e-mail está cadastrado. Os testes trocam por uma versão que
   * guarda a promessa para poder esperar.
   */
  runInBackground?: (task: () => Promise<void>) => void
}

const defaultBackground = (task: () => Promise<void>) => {
  task().catch((error: unknown) => {
    // Sem e-mail, token ou dados do usuário no log.
    // O status HTTP (quando houver, ex.: Brevo) ajuda a diagnosticar sem expor nada.
    const status = error instanceof Error && 'status' in error && typeof error.status === 'number' ? error.status : undefined
    // eslint-disable-next-line no-console
    console.error(JSON.stringify({ evento: 'password_reset.send_failed', erro: error instanceof Error ? error.name : 'desconhecido', status }))
  })
}

function fieldError(path: string, message: string): AppError {
  return new AppError(400, 'VALIDATION_ERROR', 'Dados inválidos. Revise os campos destacados.', [{ path, message }])
}

export function createPasswordService({
  users,
  passwords,
  mailer,
  webOrigin,
  now = () => new Date(),
  runInBackground = defaultBackground,
}: PasswordServiceDeps) {
  return {
    /**
     * Pede o link de redefinição. A resposta é a mesma exista ou não a conta;
     * o trabalho (gravar token e enviar) acontece em segundo plano.
     */
    async requestReset(email: string): Promise<void> {
      if (!mailer) {
        throw new AppError(503, 'MAIL_NOT_CONFIGURED', 'A recuperação de senha por e-mail está indisponível no momento.')
      }
      const user = await users.findByEmail(email)
      if (!user) return

      runInBackground(async () => {
        const at = now()
        const last = await passwords.lastResetRequestAt(user.id)
        // Evita usar o formulário para lotar a caixa de entrada de alguém.
        if (last && at.getTime() - last.getTime() < RESET_EMAIL_COOLDOWN_MS) return

        const token = generateResetToken()
        await passwords.createResetToken({
          userId: user.id,
          tokenHash: hashResetToken(token),
          expiresAt: new Date(at.getTime() + RESET_TOKEN_TTL_MS),
          now: at,
        })
        // Token no fragmento (#): não vai para logs de servidor nem no Referer.
        const link = `${webOrigin}/redefinir-senha#token=${token}`
        await mailer.send({ to: user.email, ...buildResetEmail(user.name, link) })
      })
    },

    async resetPassword(token: string, password: string): Promise<void> {
      const userId = await passwords.consumeResetToken({
        tokenHash: hashResetToken(token),
        passwordHash: await hashPassword(password),
        now: now(),
      })
      if (!userId) throw new AppError(400, 'INVALID_RESET_TOKEN', INVALID_RESET_TOKEN_MESSAGE)
    },

    async changePassword(userId: string, currentPassword: string, newPassword: string): Promise<void> {
      const stored = await passwords.findPasswordHash(userId)
      if (!stored) throw notFound('Usuário não encontrado.')
      if (!(await verifyPassword(currentPassword, stored))) {
        throw fieldError('currentPassword', 'Senha atual incorreta.')
      }
      if (await verifyPassword(newPassword, stored)) {
        throw fieldError('newPassword', 'A nova senha precisa ser diferente da atual.')
      }
      await passwords.changePassword({ userId, passwordHash: await hashPassword(newPassword), now: now() })
    },
  }
}

export type PasswordService = ReturnType<typeof createPasswordService>

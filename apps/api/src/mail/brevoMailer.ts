import type { Mailer } from './mailer.js'

/** Endpoint de e-mail transacional da API HTTP do Brevo (v3). */
export const BREVO_SEND_URL = 'https://api.brevo.com/v3/smtp/email'

export interface BrevoOptions {
  apiKey: string
  /** Remetente no formato `Nome <email@dominio>` ou só `email@dominio`. Precisa estar verificado no Brevo. */
  from: string
  timeoutMs?: number
  /** Injetável nos testes; por padrão, o fetch global. */
  fetchImpl?: typeof fetch
}

/**
 * Falha no envio pelo Brevo. Guarda só o status HTTP (quando houver): nunca a
 * chave, o destinatário ou o corpo da resposta, que podem acabar em log.
 */
export class BrevoSendError extends Error {
  readonly status: number | undefined

  constructor(status: number | undefined) {
    super(status === undefined ? 'Falha de rede ou timeout ao enviar e-mail pelo Brevo.' : `Brevo recusou o envio (HTTP ${status}).`)
    this.name = 'BrevoSendError'
    this.status = status
  }
}

export interface Sender {
  name?: string
  email: string
}

const EMAIL = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/

/** Lê `Nome <email>` ou `email`. Devolve null se o e-mail não for válido. */
export function parseSender(from: string): Sender | null {
  const trimmed = from.trim()
  const match = trimmed.match(/^(.*?)\s*<([^<>]+)>$/)
  const email = (match ? match[2] : trimmed)?.trim() ?? ''
  if (!EMAIL.test(email)) return null
  const name = match?.[1]?.trim().replace(/^"(.*)"$/, '$1').trim()
  return name ? { name, email } : { email }
}

/**
 * Envio pela API HTTP do Brevo (porta 443). Útil onde as portas SMTP são
 * bloqueadas, como no plano gratuito da Render.
 */
export function createBrevoMailer({ apiKey, from, timeoutMs = 15000, fetchImpl = fetch }: BrevoOptions): Mailer {
  const sender = parseSender(from)
  if (!sender) throw new Error('MAIL_FROM inválido: use "Nome <email@dominio>" ou "email@dominio".')

  return {
    async send({ to, subject, text, html }) {
      let response: Response
      try {
        // A chave vai no cabeçalho, nunca na URL (URLs acabam em logs).
        response = await fetchImpl(BREVO_SEND_URL, {
          method: 'POST',
          headers: { accept: 'application/json', 'content-type': 'application/json', 'api-key': apiKey },
          body: JSON.stringify({ sender, to: [{ email: to }], subject, textContent: text, htmlContent: html }),
          signal: AbortSignal.timeout(timeoutMs),
        })
      } catch {
        throw new BrevoSendError(undefined)
      }
      if (!response.ok) throw new BrevoSendError(response.status)
    },
  }
}

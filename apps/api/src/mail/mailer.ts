import nodemailer from 'nodemailer'

export interface MailMessage {
  to: string
  subject: string
  text: string
  html: string
}

/** Porta de envio de e-mail. Os testes usam uma implementação que só guarda as mensagens. */
export interface Mailer {
  send(message: MailMessage): Promise<void>
}

export interface SmtpOptions {
  host: string
  port: number
  user: string
  password: string
  from: string
  timeoutMs?: number
}

/**
 * Envio por SMTP (ex.: Gmail com senha de app: smtp.gmail.com, porta 465).
 * Porta 465 usa TLS direto; as demais negociam STARTTLS.
 */
export function createSmtpMailer({ host, port, user, password, from, timeoutMs = 15000 }: SmtpOptions): Mailer {
  const transport = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    requireTLS: port !== 465,
    auth: { user, pass: password },
    connectionTimeout: timeoutMs,
    greetingTimeout: timeoutMs,
    socketTimeout: timeoutMs,
  })
  return {
    async send({ to, subject, text, html }) {
      await transport.sendMail({ from, to, subject, text, html })
    },
  }
}

/**
 * Só para desenvolvimento sem SMTP: imprime o e-mail no terminal da API em vez
 * de enviar. Nunca é usado em produção (ver server.ts).
 */
export function createConsoleMailer(): Mailer {
  return {
    async send({ subject, text }) {
      // eslint-disable-next-line no-console
      console.log(`\n[e-mail de desenvolvimento, não enviado] ${subject}\n${text}\n`)
    },
  }
}

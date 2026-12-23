import { describe, expect, it } from 'vitest'

import { BREVO_SEND_URL, BrevoSendError, createBrevoMailer, parseSender } from '../src/mail/brevoMailer.js'

const API_KEY = 'xkeysib-chave-falsa-de-teste'
const message = { to: 'ana@example.com', subject: 'Redefinir senha', text: 'texto', html: '<p>html</p>' }

interface Captured {
  url: string
  method: string | undefined
  headers: Record<string, string>
  body: Record<string, unknown>
}

/** fetch falso: responde com o status pedido e guarda o que foi enviado. */
function fakeFetch(respond: () => Response | Promise<Response>) {
  const calls: Captured[] = []
  const impl: typeof fetch = async (input, init) => {
    calls.push({
      url: String(input),
      method: init?.method,
      headers: Object.fromEntries(new Headers(init?.headers).entries()),
      body: JSON.parse(String(init?.body)),
    })
    return respond()
  }
  return { impl, calls }
}

/** Executa o envio e devolve o BrevoSendError lançado (falha o teste se não houver). */
async function sendError(promise: Promise<void>): Promise<BrevoSendError> {
  const error = await promise.then(() => null, (e: unknown) => e)
  if (!(error instanceof BrevoSendError)) throw new Error('esperava BrevoSendError')
  return error
}

const created = () => new Response(JSON.stringify({ messageId: '<id@brevo>' }), { status: 201 })

describe('parseSender', () => {
  it('lê "Nome <email>", com ou sem aspas, e só o e-mail', () => {
    expect(parseSender('RoçaDireta <nao-responda@rocadireta.com>')).toEqual({ name: 'RoçaDireta', email: 'nao-responda@rocadireta.com' })
    expect(parseSender('"RoçaDireta" <a@b.com>')).toEqual({ name: 'RoçaDireta', email: 'a@b.com' })
    expect(parseSender('  a@b.com ')).toEqual({ email: 'a@b.com' })
  })

  it('recusa remetente sem e-mail válido', () => {
    expect(parseSender('RoçaDireta')).toBeNull()
    expect(parseSender('RoçaDireta <sem-arroba>')).toBeNull()
    expect(parseSender('')).toBeNull()
  })
})

describe('createBrevoMailer', () => {
  it('envia pela API HTTP com a chave no cabeçalho, nunca na URL nem no corpo', async () => {
    const { impl, calls } = fakeFetch(created)
    const mailer = createBrevoMailer({ apiKey: API_KEY, from: 'RoçaDireta <nao-responda@rocadireta.com>', fetchImpl: impl })

    await mailer.send(message)

    expect(calls).toHaveLength(1)
    const [call] = calls
    expect(call?.url).toBe(BREVO_SEND_URL)
    expect(call?.method).toBe('POST')
    expect(call?.headers['api-key']).toBe(API_KEY)
    expect(call?.url).not.toContain(API_KEY)
    expect(JSON.stringify(call?.body)).not.toContain(API_KEY)
    expect(call?.body).toEqual({
      sender: { name: 'RoçaDireta', email: 'nao-responda@rocadireta.com' },
      to: [{ email: 'ana@example.com' }],
      subject: 'Redefinir senha',
      textContent: 'texto',
      htmlContent: '<p>html</p>',
    })
  })

  it('falha com o status quando o Brevo recusa, sem vazar chave nem resposta', async () => {
    const { impl } = fakeFetch(() => new Response(JSON.stringify({ code: 'unauthorized', message: `chave ${API_KEY} inválida` }), { status: 401 }))
    const mailer = createBrevoMailer({ apiKey: API_KEY, from: 'a@b.com', fetchImpl: impl })

    const error = await sendError(mailer.send(message))

    expect(error.status).toBe(401)
    expect(error.message).not.toContain(API_KEY)
    expect(error.message).not.toContain('ana@example.com')
  })

  it('transforma falha de rede ou timeout em BrevoSendError sem status', async () => {
    const { impl } = fakeFetch(() => Promise.reject(new TypeError('fetch failed')))
    const mailer = createBrevoMailer({ apiKey: API_KEY, from: 'a@b.com', fetchImpl: impl })

    const error = await sendError(mailer.send(message))

    expect(error.status).toBeUndefined()
  })

  it('não cria o mailer com remetente inválido', () => {
    expect(() => createBrevoMailer({ apiKey: API_KEY, from: 'RoçaDireta' })).toThrow(/MAIL_FROM/)
  })
})

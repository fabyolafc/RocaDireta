import request from 'supertest'
import { describe, expect, it } from 'vitest'

import { buildResetEmail, hashResetToken, RESET_EMAIL_COOLDOWN_MS, RESET_TOKEN_TTL_MS } from '../src/services/passwordService.js'
import { CHANGE_PASSWORD_LIMIT } from '../src/routes/users.js'
import { buildTestApp, validBuyer } from './helpers.js'
import { createMemoryMailer } from './inMemoryPasswords.js'

const NEW_PASSWORD = 'senha-nova-segura-123'

/** App de teste com relógio controlável e um comprador cadastrado. */
async function setup(options: { withoutMailer?: boolean } = {}) {
  let clock = new Date('2026-12-11T12:00:00Z')
  const sentMail = createMemoryMailer()
  const ctx = buildTestApp({ mailer: options.withoutMailer ? null : sentMail, now: () => clock })
  const reg = await request(ctx.app).post('/auth/register').send(validBuyer)
  return {
    ...ctx,
    token: reg.body.token as string,
    sent: sentMail.sent,
    advance: (ms: number) => {
      clock = new Date(clock.getTime() + ms)
    },
  }
}

type Ctx = Awaited<ReturnType<typeof setup>>

async function requestLink(ctx: Ctx, email: string = validBuyer.email) {
  const res = await request(ctx.app).post('/auth/forgot-password').send({ email })
  await ctx.background.flush()
  return res
}

function lastLinkToken(ctx: Ctx): string {
  const text = ctx.sent.at(-1)?.text ?? ''
  const match = text.match(/\/redefinir-senha#token=([A-Za-z0-9_-]{43})/)
  if (!match?.[1]) throw new Error('link não encontrado no e-mail')
  return match[1]
}

const sentCount = (ctx: Ctx) => ctx.sent.length

const login = (ctx: Ctx, password: string) =>
  request(ctx.app).post('/auth/login').send({ email: validBuyer.email, password })

describe('POST /auth/forgot-password', () => {
  it('envia o link para quem tem conta e guarda só o hash do token', async () => {
    const ctx = await setup()

    const res = await requestLink(ctx)

    expect(res.status).toBe(202)
    expect(sentCount(ctx)).toBe(1)
    const token = lastLinkToken(ctx)
    expect(ctx.sent[0]?.to).toBe(validBuyer.email)
    expect(ctx.sent[0]?.text).toContain('http://localhost:5173/redefinir-senha#token=')
    const [stored] = ctx.passwords.tokens()
    expect(stored?.tokenHash).toBe(hashResetToken(token))
    expect(JSON.stringify(ctx.passwords.tokens())).not.toContain(token)
  })

  it('responde igual para e-mail sem conta e não envia nada', async () => {
    const ctx = await setup()
    const known = await requestLink(ctx)

    const unknown = await requestLink(ctx, 'ninguem@nada.test')

    expect(unknown.status).toBe(known.status)
    expect(unknown.body).toEqual(known.body)
    expect(sentCount(ctx)).toBe(1)
  })

  it('não manda dois e-mails em menos de 1 minuto; depois disso, o link novo invalida o antigo', async () => {
    const ctx = await setup()
    await requestLink(ctx)
    const first = lastLinkToken(ctx)

    await requestLink(ctx)
    expect(sentCount(ctx)).toBe(1)

    ctx.advance(RESET_EMAIL_COOLDOWN_MS + 1000)
    await requestLink(ctx)
    expect(sentCount(ctx)).toBe(2)

    const old = await request(ctx.app).post('/auth/reset-password').send({ token: first, password: NEW_PASSWORD })
    expect(old.status).toBe(400)
    expect(old.body.error.code).toBe('INVALID_RESET_TOKEN')
  })

  it('sem envio de e-mail configurado responde 503', async () => {
    const ctx = await setup({ withoutMailer: true })

    const res = await requestLink(ctx)

    expect(res.status).toBe(503)
    expect(res.body.error.code).toBe('MAIL_NOT_CONFIGURED')
  })

  it('recusa e-mail inválido com 400', async () => {
    const ctx = await setup()
    const res = await requestLink(ctx, 'isso-nao-e-email')
    expect(res.status).toBe(400)
    expect(sentCount(ctx)).toBe(0)
  })
})

describe('POST /auth/reset-password', () => {
  it('troca a senha: a nova entra, a antiga não', async () => {
    const ctx = await setup()
    await requestLink(ctx)

    const res = await request(ctx.app).post('/auth/reset-password').send({ token: lastLinkToken(ctx), password: NEW_PASSWORD })

    expect(res.status).toBe(200)
    expect((await login(ctx, NEW_PASSWORD)).status).toBe(200)
    expect((await login(ctx, validBuyer.password)).status).toBe(401)
  })

  it('o link só funciona uma vez', async () => {
    const ctx = await setup()
    await requestLink(ctx)
    const token = lastLinkToken(ctx)
    await request(ctx.app).post('/auth/reset-password').send({ token, password: NEW_PASSWORD })

    const again = await request(ctx.app).post('/auth/reset-password').send({ token, password: 'outra-senha-qualquer' })

    expect(again.status).toBe(400)
    expect(again.body.error.code).toBe('INVALID_RESET_TOKEN')
    expect((await login(ctx, NEW_PASSWORD)).status).toBe(200)
  })

  it('link vencido (mais de 30 minutos) não troca a senha', async () => {
    const ctx = await setup()
    await requestLink(ctx)
    ctx.advance(RESET_TOKEN_TTL_MS + 1000)

    const res = await request(ctx.app).post('/auth/reset-password').send({ token: lastLinkToken(ctx), password: NEW_PASSWORD })

    expect(res.status).toBe(400)
    expect(res.body.error.code).toBe('INVALID_RESET_TOKEN')
    expect((await login(ctx, validBuyer.password)).status).toBe(200)
  })

  it('token inventado ou mal formado e senha curta são recusados', async () => {
    const ctx = await setup()
    await requestLink(ctx)

    const invented = await request(ctx.app)
      .post('/auth/reset-password')
      .send({ token: 'A'.repeat(43), password: NEW_PASSWORD })
    expect(invented.status).toBe(400)
    expect(invented.body.error.code).toBe('INVALID_RESET_TOKEN')

    const malformed = await request(ctx.app).post('/auth/reset-password').send({ token: 'abc', password: NEW_PASSWORD })
    expect(malformed.body.error.code).toBe('VALIDATION_ERROR')

    const short = await request(ctx.app).post('/auth/reset-password').send({ token: lastLinkToken(ctx), password: '123' })
    expect(short.body.error.code).toBe('VALIDATION_ERROR')
    expect((await login(ctx, validBuyer.password)).status).toBe(200)
  })
})

describe('PATCH /users/me/password', () => {
  const change = (ctx: Ctx, body: object, token = ctx.token) =>
    request(ctx.app).patch('/users/me/password').set('Authorization', `Bearer ${token}`).send(body)

  it('exige login', async () => {
    const ctx = await setup()
    const res = await request(ctx.app).patch('/users/me/password').send({ currentPassword: 'x', newPassword: NEW_PASSWORD })
    expect(res.status).toBe(401)
  })

  it('com a senha atual certa, troca e invalida links de redefinição pendentes', async () => {
    const ctx = await setup()
    await requestLink(ctx)
    const pending = lastLinkToken(ctx)

    const res = await change(ctx, { currentPassword: validBuyer.password, newPassword: NEW_PASSWORD })

    expect(res.status).toBe(204)
    expect((await login(ctx, NEW_PASSWORD)).status).toBe(200)
    const reuse = await request(ctx.app).post('/auth/reset-password').send({ token: pending, password: 'mais-uma-senha-1' })
    expect(reuse.body.error.code).toBe('INVALID_RESET_TOKEN')
  })

  it('senha atual errada: 400 no campo e a senha não muda', async () => {
    const ctx = await setup()

    const res = await change(ctx, { currentPassword: 'senha-errada', newPassword: NEW_PASSWORD })

    expect(res.status).toBe(400)
    expect(res.body.error.details).toEqual([{ path: 'currentPassword', message: 'Senha atual incorreta.' }])
    expect((await login(ctx, validBuyer.password)).status).toBe(200)
  })

  it('recusa senha nova igual à atual', async () => {
    const ctx = await setup()
    const res = await change(ctx, { currentPassword: validBuyer.password, newPassword: validBuyer.password })
    expect(res.status).toBe(400)
    expect(res.body.error.details[0].path).toBe('newPassword')
  })

  it(`bloqueia depois de ${CHANGE_PASSWORD_LIMIT} tentativas`, async () => {
    const ctx = await setup()
    for (let i = 0; i < CHANGE_PASSWORD_LIMIT; i++) {
      await change(ctx, { currentPassword: 'errada', newPassword: NEW_PASSWORD })
    }
    const res = await change(ctx, { currentPassword: validBuyer.password, newPassword: NEW_PASSWORD })
    expect(res.status).toBe(429)
  })
})

describe('e-mail de redefinição', () => {
  it('escapa o nome no HTML', () => {
    const { html, text } = buildResetEmail('<b>Ana</b> Silva', 'http://localhost:5173/redefinir-senha#token=x')
    expect(html).not.toContain('<b>Ana</b>')
    expect(html).toContain('&#60;b&#62;Ana&#60;/b&#62;')
    expect(text).toContain('Olá, <b>Ana</b>!')
  })
})

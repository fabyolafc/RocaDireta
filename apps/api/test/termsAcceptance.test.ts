import request from 'supertest'
import { describe, expect, it } from 'vitest'

import { ACCEPT_TERMS_MESSAGE, CURRENT_TERMS_VERSION } from '../src/domain/legal.js'
import { buildTestApp, validBuyer } from './helpers.js'

const { acceptTerms: _accepted, ...withoutAcceptance } = validBuyer

describe('aceite dos termos no cadastro', () => {
  it('recusa o cadastro sem o aceite e não cria a conta', async () => {
    const { app, users } = buildTestApp()

    const res = await request(app).post('/auth/register').send(withoutAcceptance)

    expect(res.status).toBe(400)
    expect(res.body.error.details).toEqual([{ path: 'acceptTerms', message: ACCEPT_TERMS_MESSAGE }])
    expect(users.all()).toHaveLength(0)
  })

  it('recusa aceite falso ou que não seja booleano', async () => {
    const { app, users } = buildTestApp()
    for (const acceptTerms of [false, 'true', 1, null]) {
      expect((await request(app).post('/auth/register').send({ ...withoutAcceptance, acceptTerms })).status).toBe(400)
    }
    expect(users.all()).toHaveLength(0)
  })

  it('grava a versão vigente e a data do aceite (definidas pelo servidor)', async () => {
    const { app, users } = buildTestApp()
    const before = Date.now()

    const res = await request(app)
      .post('/auth/register')
      .send({ ...validBuyer, termsVersion: '1999-01-01' })

    // Versão enviada pelo cliente não é aceita: o corpo é estrito.
    expect(res.status).toBe(400)

    const ok = await request(app).post('/auth/register').send(validBuyer)
    expect(ok.status).toBe(201)
    const [stored] = users.all()
    expect(stored).toMatchObject({ termsVersion: CURRENT_TERMS_VERSION })
    expect(stored?.termsAcceptedAt?.getTime()).toBeGreaterThanOrEqual(before)
  })
})

import express from 'express'
import request from 'supertest'
import { describe, expect, it } from 'vitest'

import { authenticate, requireRole } from '../src/middlewares/authenticate.js'
import { errorHandler } from '../src/middlewares/errorHandler.js'
import { createTokenService } from '../src/utils/token.js'
import { TEST_SECRET } from './helpers.js'

// App mínimo só para exercitar requireRole, que as próximas etapas
// (produtos, demandas) usarão nas rotas reais.
function buildApp() {
  const tokens = createTokenService(TEST_SECRET, '15m')
  const app = express()
  app.post('/somente-produtor', authenticate(tokens), requireRole('PRODUCER'), (_req, res) => {
    res.json({ ok: true })
  })
  app.use(errorHandler)
  return { app, tokens }
}

describe('requireRole', () => {
  it('permite o papel exigido', async () => {
    const { app, tokens } = buildApp()
    const token = await tokens.sign({ userId: 'u1', role: 'PRODUCER' })

    const res = await request(app).post('/somente-produtor').set('Authorization', `Bearer ${token}`)

    expect(res.status).toBe(200)
  })

  it('nega outro papel com 403', async () => {
    const { app, tokens } = buildApp()
    const token = await tokens.sign({ userId: 'u2', role: 'BUYER' })

    const res = await request(app).post('/somente-produtor').set('Authorization', `Bearer ${token}`)

    expect(res.status).toBe(403)
    expect(res.body.error.code).toBe('FORBIDDEN')
  })

  it('nega sem autenticação com 401 antes de checar o papel', async () => {
    const { app } = buildApp()

    const res = await request(app).post('/somente-produtor')

    expect(res.status).toBe(401)
  })

  it('recusa cabeçalho Authorization em formato inesperado', async () => {
    const { app, tokens } = buildApp()
    const token = await tokens.sign({ userId: 'u1', role: 'PRODUCER' })

    const res = await request(app).post('/somente-produtor').set('Authorization', `Token ${token}`)

    expect(res.status).toBe(401)
  })
})

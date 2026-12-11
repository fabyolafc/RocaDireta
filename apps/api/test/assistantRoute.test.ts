import request from 'supertest'
import { describe, expect, it } from 'vitest'

import { LlmUnavailableError, type LlmClient } from '../src/ai/llm.js'
import { buildTestApp, validBuyer } from './helpers.js'
import { finalTurn, scriptedLlm } from './scriptedLlm.js'

async function setup(llm: LlmClient | null) {
  const ctx = buildTestApp({ llm })
  const res = await request(ctx.app).post('/auth/register').send(validBuyer)
  return { app: ctx.app, token: `Bearer ${res.body.token as string}` }
}

const ok = finalTurn({ resposta: 'Posso ajudar a buscar produtos.', itens: [], foraDoEscopo: false })

describe('POST /assistant', () => {
  it('exige login', async () => {
    const { app } = await setup(scriptedLlm([ok]).llm)
    expect((await request(app).post('/assistant').send({ mensagem: 'alface' })).status).toBe(401)
  })

  it('responde 503 AI_NOT_CONFIGURED sem LLM, e o status informa indisponível', async () => {
    const { app, token } = await setup(null)
    const res = await request(app).post('/assistant').set('Authorization', token).send({ mensagem: 'alface' })
    expect(res.status).toBe(503)
    expect(res.body.error.code).toBe('AI_NOT_CONFIGURED')
    const status = await request(app).get('/assistant/status').set('Authorization', token)
    expect(status.body).toEqual({ disponivel: false })
  })

  it.each([
    [{}, 'sem mensagem'],
    [{ mensagem: 'oi' }, 'curta demais'],
    [{ mensagem: 'x'.repeat(1001) }, 'longa demais'],
    [{ mensagem: 'alface', modelo: 'outro' }, 'campo extra'],
  ])('valida o corpo (%j: %s)', async (body: object, _label: string) => {
    const { app, token } = await setup(scriptedLlm([ok]).llm)
    const res = await request(app).post('/assistant').set('Authorization', token).send(body)
    expect(res.status).toBe(400)
  })

  it('devolve a resposta estruturada do agente', async () => {
    const { app, token } = await setup(scriptedLlm([ok]).llm)
    const res = await request(app).post('/assistant').set('Authorization', token).send({ mensagem: 'Quero alface' })
    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({
      resposta: 'Posso ajudar a buscar produtos.',
      itens: [],
      encerramento: 'RESPOSTA',
      ferramentasUsadas: [],
    })
  })

  it('provedor fora do ar vira 503 AI_UNAVAILABLE sem detalhes internos', async () => {
    const failing: LlmClient = async () => {
      throw new LlmUnavailableError(529)
    }
    const { app, token } = await setup(failing)
    const res = await request(app).post('/assistant').set('Authorization', token).send({ mensagem: 'Quero alface' })
    expect(res.status).toBe(503)
    expect(res.body.error.code).toBe('AI_UNAVAILABLE')
    expect(JSON.stringify(res.body)).not.toContain('529')
  })

  it('limita perguntas por usuário', async () => {
    const { app, token } = await setup(scriptedLlm(() => ok).llm)
    const statuses: number[] = []
    for (let i = 0; i < 9; i++) {
      statuses.push((await request(app).post('/assistant').set('Authorization', token).send({ mensagem: 'alface' })).status)
    }
    expect(statuses.slice(0, 8).every((s) => s === 200)).toBe(true)
    expect(statuses[8]).toBe(429)
  })
})

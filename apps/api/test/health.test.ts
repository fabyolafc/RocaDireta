import express from 'express'
import request from 'supertest'
import { describe, expect, it } from 'vitest'

import { createHealthRouter } from '../src/routes/health.js'
import { buildTestApp } from './helpers.js'

const appWith = (check: () => Promise<void>, timeoutMs?: number) => express().use(createHealthRouter(check, timeoutMs))

describe('verificação da API', () => {
  it('/health/db responde 200 com o banco no ar', async () => {
    const res = await request(buildTestApp().app).get('/health/db')
    expect(res.status).toBe(200)
    expect(res.body).toEqual({ status: 'ok', database: 'ok' })
  })

  it('com o banco fora, /health/db responde 503 sem detalhes e /health continua 200', async () => {
    const app = appWith(async () => {
      throw new Error('connect ECONNREFUSED host-secreto:5432')
    })
    const res = await request(app).get('/health/db')
    expect(res.status).toBe(503)
    expect(res.body).toEqual({ status: 'error', database: 'unavailable' })
    expect(res.text).not.toContain('host-secreto')
    expect((await request(app).get('/health')).status).toBe(200)
  })

  it('banco que não responde vira 503, sem deixar a requisição presa', async () => {
    const app = appWith(() => new Promise(() => undefined), 20)
    expect((await request(app).get('/health/db')).status).toBe(503)
  })
})

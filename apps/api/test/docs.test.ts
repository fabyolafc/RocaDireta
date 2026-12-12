import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { z } from 'zod'

import { buildOpenApiSpec } from '../src/docs/openapi.js'
import { renderHomePage } from '../src/routes/docs.js'
import { buildTestApp } from './helpers.js'

describe('página inicial da API', () => {
  it('apresenta o projeto e aponta para o Swagger', async () => {
    const { app } = buildTestApp()
    const res = await request(app).get('/')
    expect(res.status).toBe(200)
    expect(res.headers['content-type']).toMatch(/text\/html/)
    expect(res.text).toContain('RoçaDireta API')
    expect(res.text).toContain('href="/docs"')
    expect(res.text).toContain('href="http://localhost:5173"')
  })

  it('escapa a origem do site antes de pôr no HTML', () => {
    const html = renderHomePage('"><script>alert(1)</script>')
    expect(html).not.toContain('<script>')
    expect(html).toContain('&quot;&gt;&lt;script&gt;')
  })
})

describe('documentação OpenAPI', () => {
  it('serve a especificação em /openapi.json', async () => {
    const { app } = buildTestApp()
    const res = await request(app).get('/openapi.json')
    expect(res.status).toBe(200)
    expect(res.body.openapi).toBe('3.1.0')
    expect(res.body.components.securitySchemes.bearerAuth.scheme).toBe('bearer')
  })

  it('serve o Swagger UI em /docs/', async () => {
    const { app } = buildTestApp()
    const res = await request(app).get('/docs/')
    expect(res.status).toBe(200)
    expect(res.text).toContain('swagger-ui')
  })

  it('o corpo documentado vem do schema Zod real', async () => {
    const { app } = buildTestApp()
    const res = await request(app).get('/openapi.json')
    const registerBody = z.object({
      required: z.array(z.string()),
      properties: z.object({ role: z.object({ enum: z.array(z.string()) }) }),
    })
    const body = registerBody.parse(res.body.paths['/auth/register'].post.requestBody.content['application/json'].schema)
    expect(body.required).toEqual(expect.arrayContaining(['name', 'email', 'password', 'role']))
    expect(body.properties.role.enum).toEqual(['PRODUCER', 'BUYER'])
  })

  it('rota protegida declara o Bearer e o 401', () => {
    const post = buildOpenApiSpec().paths['/orders'].post
    expect(post.security).toEqual([{ bearerAuth: [] }])
    expect(post.responses).toHaveProperty('401')
  })

  it('rota pública não exige token', () => {
    const get = buildOpenApiSpec().paths['/products'].get
    expect(get.security).toBeUndefined()
    expect(get.responses).not.toHaveProperty('401')
  })
})

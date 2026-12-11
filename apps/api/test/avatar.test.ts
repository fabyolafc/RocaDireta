import request from 'supertest'
import { describe, expect, it } from 'vitest'

import { MAX_IMAGE_BYTES } from '../src/domain/imageFiles.js'
import { buildTestApp, CATEGORIES, validBuyer, validProducer } from './helpers.js'
import { makeJpeg, makePng } from './imageFixtures.js'

// Foto de perfil e slogan do produtor.

async function setup() {
  const ctx = buildTestApp()
  const register = async (body: object) => (await request(ctx.app).post('/auth/register').send(body)).body.token as string
  const producer = await register({ ...validProducer, producerProfile: { farmName: 'Sítio Boa Vista', slogan: 'Do pé para a mesa' } })
  const buyer = await register(validBuyer)
  const as = (token: string) => ({ Authorization: `Bearer ${token}` })
  const upload = (token: string | null, file: Buffer, type = 'image/jpeg') => {
    const req = request(ctx.app).put('/users/me/avatar').set('Content-Type', type)
    return (token ? req.set(as(token)) : req).send(file)
  }
  const me = async (token: string) => (await request(ctx.app).get('/users/me').set(as(token))).body.user
  return { ...ctx, producer, buyer, as, upload, me }
}

describe('foto de perfil', () => {
  it('envia a foto, sem metadados, e ela é servida publicamente', async () => {
    const { app, buyer, upload, me } = await setup()
    expect((await me(buyer)).avatarId).toBeNull()

    const res = await upload(buyer, makeJpeg())
    expect(res.status).toBe(200)
    const avatarId = res.body.user.avatarId as string
    expect(avatarId).toMatch(/^[0-9a-f-]{36}$/)
    expect((await me(buyer)).avatarId).toBe(avatarId)

    const file = await request(app).get(`/avatars/${avatarId}`).buffer(true)
    expect(file.status).toBe(200)
    expect(file.headers['content-type']).toBe('image/jpeg')
    expect(Buffer.from(file.body as Buffer).toString('latin1')).not.toContain('GPS')
  })

  it('trocar a foto gera um id novo e apaga a anterior', async () => {
    const { app, buyer, upload } = await setup()
    const first = (await upload(buyer, makeJpeg())).body.user.avatarId as string
    const second = (await upload(buyer, makePng(), 'image/png')).body.user.avatarId as string

    expect(second).not.toBe(first)
    expect((await request(app).get(`/avatars/${first}`)).status).toBe(404)
    expect((await request(app).get(`/avatars/${second}`)).status).toBe(200)
  })

  it('remove a foto', async () => {
    const { app, buyer, as, upload } = await setup()
    const avatarId = (await upload(buyer, makeJpeg())).body.user.avatarId as string

    const res = await request(app).delete('/users/me/avatar').set(as(buyer))
    expect(res.status).toBe(200)
    expect(res.body.user.avatarId).toBeNull()
    expect((await request(app).get(`/avatars/${avatarId}`)).status).toBe(404)
  })

  it('recusa arquivo que não é imagem, mesmo com Content-Type de imagem', async () => {
    const { buyer, upload, me } = await setup()
    const res = await upload(buyer, Buffer.from('<script>alert(1)</script>'), 'image/png')

    expect(res.status).toBe(400)
    expect(res.body.error.details[0].path).toBe('image')
    expect((await me(buyer)).avatarId).toBeNull()
  })

  it('recusa foto acima de 2 MB', async () => {
    const { buyer, upload } = await setup()
    const big = Buffer.concat([makeJpeg(), Buffer.alloc(MAX_IMAGE_BYTES)])
    expect((await upload(buyer, big)).status).toBe(413)
  })

  it('sem login não envia nem remove (401)', async () => {
    const { app, upload } = await setup()
    expect((await upload(null, makeJpeg())).status).toBe(401)
    expect((await request(app).delete('/users/me/avatar')).status).toBe(401)
  })

  it('id inexistente ou inválido é 404/400', async () => {
    const { app } = await setup()
    expect((await request(app).get('/avatars/00000000-0000-4000-8000-000000000000')).status).toBe(404)
    expect((await request(app).get('/avatars/nao-e-uuid')).status).toBe(400)
  })
})

describe('produtor no produto: foto e slogan', () => {
  it('o produto mostra a foto e o slogan do produtor, sem dados pessoais a mais', async () => {
    const { app, producer, as, upload } = await setup()
    const avatarId = (await upload(producer, makeJpeg())).body.user.avatarId as string
    const created = await request(app).post('/products').set(as(producer)).send({
      name: 'Alface',
      categoryId: CATEGORIES.vegetables.id,
      quantity: '50',
      unit: 'BUNCH',
      price: '2.50',
      pickupAvailable: true,
    })

    const res = await request(app).get(`/products/${created.body.product.id}`)
    expect(res.body.product.producer).toMatchObject({ avatarId, slogan: 'Do pé para a mesa' })
    expect(JSON.stringify(res.body)).not.toContain(validProducer.email)
  })

  it('slogan acima de 80 caracteres é recusado', async () => {
    const { app, producer, as } = await setup()
    const res = await request(app)
      .patch('/users/me')
      .set(as(producer))
      .send({ producerProfile: { slogan: 'x'.repeat(81) } })
    expect(res.status).toBe(400)
    expect(res.body.error.details[0].path).toBe('producerProfile.slogan')
  })

  it('comprador não tem slogan de produtor', async () => {
    const { app, buyer, as } = await setup()
    const res = await request(app).patch('/users/me').set(as(buyer)).send({ producerProfile: { slogan: 'Oi' } })
    expect(res.status).toBe(400)
  })
})

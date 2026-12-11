import request from 'supertest'
import { describe, expect, it } from 'vitest'

import { buildTestApp, CATEGORIES, validBuyer, validProducer } from './helpers.js'
import { makeJpeg, makePng, makeWebp } from './imageFixtures.js'

async function setup() {
  const ctx = buildTestApp()
  const register = async (body: object) => (await request(ctx.app).post('/auth/register').send(body)).body.token as string
  const producer = await register(validProducer)
  const otherProducer = await register({
    ...validProducer,
    email: 'joao@outrositio.test',
    producerProfile: { farmName: 'Fazenda Outro' },
  })
  const buyer = await register(validBuyer)
  const as = (token: string) => ({ Authorization: `Bearer ${token}` })

  const createProduct = async (token: string) =>
    (
      await request(ctx.app)
        .post('/products')
        .set(as(token))
        .send({
          name: 'Alface',
          categoryId: CATEGORIES.vegetables.id,
          quantity: '50',
          unit: 'BUNCH',
          price: '2.50',
          pickupAvailable: true,
        })
    ).body.product as { id: string }
  const product = await createProduct(producer)

  const upload = (token: string | null, file: Buffer, type = 'image/jpeg', productId = product.id) => {
    const req = request(ctx.app).post(`/products/${productId}/images`).set('Content-Type', type)
    return (token ? req.set(as(token)) : req).send(file)
  }

  return { ...ctx, producer, otherProducer, buyer, as, product, createProduct, upload }
}

describe('fotos de produto', () => {
  it('produtor envia foto; ela aparece no produto e é servida sem metadados', async () => {
    const { app, producer, upload, product } = await setup()

    const res = await upload(producer, makeJpeg())

    expect(res.status).toBe(201)
    expect(res.body.product.images).toHaveLength(1)
    const imageId = res.body.product.images[0].id as string

    const file = await request(app).get(`/images/${imageId}`).buffer(true)
    expect(file.status).toBe(200)
    expect(file.headers['content-type']).toBe('image/jpeg')
    expect(file.headers['cache-control']).toContain('immutable')
    expect(file.headers['cross-origin-resource-policy']).toBe('cross-origin')
    expect(file.headers['x-content-type-options']).toBe('nosniff')
    expect(Buffer.from(file.body as Buffer).toString('latin1')).not.toContain('GPS')

    // Público: catálogo e página do produto trazem as fotos.
    expect((await request(app).get(`/products/${product.id}`)).body.product.images).toEqual([{ id: imageId }])
    expect((await request(app).get('/products')).body.items[0].images).toEqual([{ id: imageId }])
  })

  it('o tipo vem dos bytes, não do Content-Type declarado', async () => {
    const { app, producer, upload } = await setup()

    const res = await upload(producer, makePng(), 'image/jpeg')
    const file = await request(app).get(`/images/${res.body.product.images[0].id}`)

    expect(file.headers['content-type']).toBe('image/png')
  })

  it('aceita WebP', async () => {
    const { producer, upload } = await setup()

    expect((await upload(producer, makeWebp(), 'image/webp')).status).toBe(201)
  })

  it.each([
    ['SVG (pode conter script)', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'), 'image/svg+xml'],
    ['GIF', Buffer.from('GIF89a\x01\x00\x01\x00\x00\x00\x00;', 'latin1'), 'image/gif'],
    ['texto disfarçado de JPEG', Buffer.from('não sou uma foto'), 'image/jpeg'],
    ['JPEG corrompido', makeJpeg().subarray(0, 30), 'image/jpeg'],
  ])('recusa %s (400) e nada é gravado', async (_label, file, type) => {
    const { app, producer, upload, product } = await setup()

    const res = await upload(producer, file, type)

    expect(res.status).toBe(400)
    expect((await request(app).get(`/products/${product.id}`)).body.product.images).toEqual([])
  })

  it('recusa corpo JSON em vez do arquivo (400)', async () => {
    const { app, as, producer, product } = await setup()

    const res = await request(app).post(`/products/${product.id}/images`).set(as(producer)).send({ url: 'http://x' })

    expect(res.status).toBe(400)
  })

  it('recusa foto maior que 2 MB (413)', async () => {
    const { producer, upload } = await setup()
    const big = Buffer.concat([makeJpeg(), Buffer.alloc(2 * 1024 * 1024)])

    const res = await upload(producer, big)

    expect(res.status).toBe(413)
    expect(res.body.error.message).toBe('Foto grande demais. Cada foto pode ter até 2 MB.')
  })

  it('limite de 5 fotos por produto (409 na sexta)', async () => {
    const { producer, upload } = await setup()
    for (let i = 0; i < 5; i++) expect((await upload(producer, makeJpeg())).status).toBe(201)

    const sixth = await upload(producer, makeJpeg())

    expect(sixth.status).toBe(409)
    expect(sixth.body.error.message).toMatch(/até 5 fotos/)
  })

  it('só o dono envia: outro produtor 404, comprador 403, sem login 401', async () => {
    const { producer: _p, otherProducer, buyer, upload, products, product } = await setup()

    expect((await upload(otherProducer, makeJpeg())).status).toBe(404)
    expect((await upload(buyer, makeJpeg())).status).toBe(403)
    expect((await upload(null, makeJpeg())).status).toBe(401)
    expect((await products.findById(product.id))?.images).toEqual([])
  })

  it('remove foto: só o dono, só do próprio produto', async () => {
    const { app, as, producer, otherProducer, upload, product, createProduct } = await setup()
    const imageId = (await upload(producer, makeJpeg())).body.product.images[0].id as string
    const otherProduct = await createProduct(producer)

    // Outro produtor não remove (404), nem pelo id de outro produto do dono.
    expect((await request(app).delete(`/products/${product.id}/images/${imageId}`).set(as(otherProducer))).status).toBe(404)
    expect((await request(app).delete(`/products/${otherProduct.id}/images/${imageId}`).set(as(producer))).status).toBe(404)
    expect((await request(app).get(`/images/${imageId}`)).status).toBe(200)

    const res = await request(app).delete(`/products/${product.id}/images/${imageId}`).set(as(producer))

    expect(res.status).toBe(200)
    expect(res.body.product.images).toEqual([])
    expect((await request(app).get(`/images/${imageId}`)).status).toBe(404)
  })

  it('foto inexistente responde 404 e id inválido 400', async () => {
    const { app } = await setup()

    expect((await request(app).get('/images/00000000-0000-4000-8000-000000000000')).status).toBe(404)
    expect((await request(app).get('/images/../etc/passwd')).status).toBe(404)
    expect((await request(app).get('/images/nao-e-uuid')).status).toBe(400)
  })
})

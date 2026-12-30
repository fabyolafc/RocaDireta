import request from 'supertest'
import { describe, expect, it } from 'vitest'

import { buildTestApp, CATEGORIES, validBuyer, validProducer } from './helpers.js'

const validProduct = {
  name: 'Alface crespa',
  description: 'Colhida no dia, sem agrotóxico.',
  categoryId: CATEGORIES.vegetables.id,
  quantity: '50',
  unit: 'BUNCH',
  price: '3,50',
  pickupAvailable: true,
} as const

async function setup() {
  const ctx = buildTestApp()
  const register = async (body: object) =>
    (await request(ctx.app).post('/auth/register').send(body)).body.token as string

  const producerToken = await register(validProducer)
  const otherProducerToken = await register({
    ...validProducer,
    email: 'joao@outrositio.test',
    city: 'Recife',
    state: 'PE',
    producerProfile: { farmName: 'Fazenda Outro' },
  })
  const buyerToken = await register(validBuyer)

  const createProduct = async (token: string, body: object = validProduct) =>
    request(ctx.app).post('/products').set('Authorization', `Bearer ${token}`).send(body)

  return { ...ctx, producerToken, otherProducerToken, buyerToken, createProduct }
}

describe('GET /categories', () => {
  it('lista só categorias ativas, sem autenticação', async () => {
    const { app } = buildTestApp()

    const res = await request(app).get('/categories')

    expect(res.status).toBe(200)
    const slugs = res.body.items.map((c: { slug: string }) => c.slug)
    expect(slugs).toContain('hortalicas')
    expect(slugs).not.toContain('antiga')
  })

  it('mostra "Outros" por último, mesmo vindo antes de "Ovos" na ordem alfabética', async () => {
    const { app } = buildTestApp()

    const res = await request(app).get('/categories')

    const slugs: string[] = res.body.items.map((c: { slug: string }) => c.slug)
    expect(slugs.at(-1)).toBe('outros')
    expect(slugs.indexOf('ovos')).toBeLessThan(slugs.indexOf('outros'))
  })
})

describe('POST /products', () => {
  it('aceita banana vendida por penca e recusa unidade fora da lista', async () => {
    const { createProduct, producerToken } = await setup()
    const banana = { ...validProduct, name: 'Banana prata', categoryId: CATEGORIES.fruits.id }

    const accepted = await createProduct(producerToken, { ...banana, unit: 'HAND' })
    const rejected = await createProduct(producerToken, { ...banana, unit: 'PENCA' })

    expect(accepted.status).toBe(201)
    expect(accepted.body.product).toMatchObject({ name: 'Banana prata', unit: 'HAND' })
    expect(rejected.status).toBe(400)
  })

  it('produtor cria produto; dono vem do token e preço é normalizado', async () => {
    const { createProduct, producerToken, users } = await setup()

    const res = await createProduct(producerToken, {
      ...validProduct,
    })

    expect(res.status).toBe(201)
    const producer = users.all().find((u) => u.email === validProducer.email)
    expect(res.body.product).toMatchObject({
      name: 'Alface crespa',
      price: '3.50',
      status: 'ACTIVE',
      producer: { id: producer?.id, farmName: 'Sítio Boa Vista', state: 'SP' },
    })
  })

  it('recusa campo producerId no corpo (não permite forjar o dono)', async () => {
    const { createProduct, producerToken } = await setup()

    const res = await createProduct(producerToken, {
      ...validProduct,
      producerId: '00000000-0000-4000-8000-000000000000',
    })

    expect(res.status).toBe(400)
  })

  it('comprador não pode criar produto (403)', async () => {
    const { createProduct, buyerToken, products } = await setup()

    const res = await createProduct(buyerToken)

    expect(res.status).toBe(403)
    expect(products.all()).toHaveLength(0)
  })

  it('sem login responde 401', async () => {
    const { app } = buildTestApp()

    const res = await request(app).post('/products').send(validProduct)

    expect(res.status).toBe(401)
  })

  it.each([
    ['preço zero', { price: '0' }, 'price'],
    ['preço com 3 casas', { price: '1.999' }, 'price'],
    ['preço negativo', { price: '-5' }, 'price'],
    ['quantidade zero', { quantity: 0 }, 'quantity'],
    ['unidade inválida', { unit: 'TONELADA' }, 'unit'],
    ['sem entrega nem retirada', { pickupAvailable: false, deliveryAvailable: false }, 'pickupAvailable'],
  ])('recusa %s com 400', async (_label, override, path) => {
    const { createProduct, producerToken } = await setup()

    const res = await createProduct(producerToken, { ...validProduct, ...override })

    expect(res.status).toBe(400)
    expect(res.body.error.details).toContainEqual(expect.objectContaining({ path }))
  })

  it('recusa categoria desativada', async () => {
    const { createProduct, producerToken } = await setup()

    const res = await createProduct(producerToken, {
      ...validProduct,
      categoryId: CATEGORIES.retired.id,
    })

    expect(res.status).toBe(400)
    expect(res.body.error.details).toContainEqual(
      expect.objectContaining({ path: 'categoryId' }),
    )
  })
})

describe('PATCH e DELETE /products/:id', () => {
  it('dono edita preço e estoque', async () => {
    const { app, createProduct, producerToken } = await setup()
    const { body } = await createProduct(producerToken)

    const res = await request(app)
      .patch(`/products/${body.product.id}`)
      .set('Authorization', `Bearer ${producerToken}`)
      .send({ price: 4, quantity: '0' })

    expect(res.status).toBe(200)
    expect(res.body.product).toMatchObject({ price: '4.00', quantity: '0' })
  })

  it('outro produtor recebe 404 ao editar ou desativar (sem revelar que existe)', async () => {
    const { app, createProduct, producerToken, otherProducerToken, products } = await setup()
    const { body } = await createProduct(producerToken)
    const url = `/products/${body.product.id}`

    const patch = await request(app)
      .patch(url)
      .set('Authorization', `Bearer ${otherProducerToken}`)
      .send({ price: '0.01' })
    const del = await request(app).delete(url).set('Authorization', `Bearer ${otherProducerToken}`)

    expect(patch.status).toBe(404)
    expect(del.status).toBe(404)
    expect(products.all()[0]).toMatchObject({ price: '3.50', status: 'ACTIVE' })
  })

  it('não deixa remover entrega e retirada ao mesmo tempo', async () => {
    const { app, createProduct, producerToken } = await setup()
    const { body } = await createProduct(producerToken)

    const res = await request(app)
      .patch(`/products/${body.product.id}`)
      .set('Authorization', `Bearer ${producerToken}`)
      .send({ pickupAvailable: false })

    expect(res.status).toBe(400)
  })

  it('DELETE desativa em vez de apagar', async () => {
    const { app, createProduct, producerToken, products } = await setup()
    const { body } = await createProduct(producerToken)

    const res = await request(app)
      .delete(`/products/${body.product.id}`)
      .set('Authorization', `Bearer ${producerToken}`)

    expect(res.status).toBe(200)
    expect(res.body.product.status).toBe('INACTIVE')
    expect(products.all()).toHaveLength(1)
  })

  it('ID que não é UUID responde 400, não 500', async () => {
    const { app, producerToken } = await setup()

    const res = await request(app)
      .patch('/products/1%20OR%201=1')
      .set('Authorization', `Bearer ${producerToken}`)
      .send({ price: '1' })

    expect(res.status).toBe(400)
  })
})

describe('GET /products (catálogo público)', () => {
  it('mostra ativos com estoque e esconde inativos e esgotados', async () => {
    const { app, createProduct, producerToken } = await setup()
    await createProduct(producerToken)
    const inactive = (await createProduct(producerToken, { ...validProduct, name: 'Couve' })).body
    const soldOut = (await createProduct(producerToken, { ...validProduct, name: 'Rúcula' })).body
    const auth = { Authorization: `Bearer ${producerToken}` }
    await request(app).delete(`/products/${inactive.product.id}`).set(auth)
    await request(app).patch(`/products/${soldOut.product.id}`).set(auth).send({ quantity: '0' })

    const res = await request(app).get('/products')

    expect(res.status).toBe(200)
    expect(res.body.items.map((p: { name: string }) => p.name)).toEqual(['Alface crespa'])
    expect(res.body).toMatchObject({ total: 1, page: 1, pageSize: 20, totalPages: 1 })
  })

  it('não expõe e-mail nem telefone do produtor', async () => {
    const { app, createProduct, producerToken } = await setup()
    await createProduct(producerToken)

    const res = await request(app).get('/products')

    const text = JSON.stringify(res.body)
    expect(text).not.toContain(validProducer.email)
    expect(res.body.items[0].producer).not.toHaveProperty('email')
    expect(res.body.items[0].producer).not.toHaveProperty('phone')
  })

  it('filtra por UF do produtor', async () => {
    const { app, createProduct, producerToken, otherProducerToken } = await setup()
    await createProduct(producerToken)
    await createProduct(otherProducerToken, { ...validProduct, name: 'Manga' })

    const res = await request(app).get('/products').query({ state: 'pe' })

    expect(res.body.items.map((p: { name: string }) => p.name)).toEqual(['Manga'])
  })

  it.each([
    ['pageSize acima do limite', { pageSize: 500 }],
    ['ordenação desconhecida', { sort: 'name; DROP TABLE' }],
    ['UF inválida', { state: 'ZZ' }],
  ])('recusa %s com 400', async (_label, query) => {
    const { app } = buildTestApp()

    const res = await request(app).get('/products').query(query)

    expect(res.status).toBe(400)
  })
})

describe('GET /products/:id e /products/mine', () => {
  it('produto inativo: 404 para o público e para outros, visível para o dono', async () => {
    const { app, createProduct, producerToken, otherProducerToken } = await setup()
    const { body } = await createProduct(producerToken)
    const url = `/products/${body.product.id}`
    await request(app).delete(url).set('Authorization', `Bearer ${producerToken}`)

    const anonymous = await request(app).get(url)
    const other = await request(app).get(url).set('Authorization', `Bearer ${otherProducerToken}`)
    const owner = await request(app).get(url).set('Authorization', `Bearer ${producerToken}`)

    expect(anonymous.status).toBe(404)
    expect(other.status).toBe(404)
    expect(owner.status).toBe(200)
  })

  it('token inválido em rota pública não bloqueia, só não dá privilégio', async () => {
    const { app, createProduct, producerToken } = await setup()
    const { body } = await createProduct(producerToken)

    const res = await request(app)
      .get(`/products/${body.product.id}`)
      .set('Authorization', 'Bearer token-invalido')

    expect(res.status).toBe(200)
  })

  it('/products/mine lista só os produtos do produtor, inclusive inativos', async () => {
    const { app, createProduct, producerToken, otherProducerToken } = await setup()
    const mine = (await createProduct(producerToken)).body
    await createProduct(otherProducerToken, { ...validProduct, name: 'Manga' })
    await request(app)
      .delete(`/products/${mine.product.id}`)
      .set('Authorization', `Bearer ${producerToken}`)

    const res = await request(app).get('/products/mine').set('Authorization', `Bearer ${producerToken}`)

    expect(res.status).toBe(200)
    expect(res.body.items).toHaveLength(1)
    expect(res.body.items[0]).toMatchObject({ name: 'Alface crespa', status: 'INACTIVE' })
  })

  it('/products/mine é só para produtores', async () => {
    const { app, buyerToken } = await setup()

    const res = await request(app).get('/products/mine').set('Authorization', `Bearer ${buyerToken}`)

    expect(res.status).toBe(403)
  })
})

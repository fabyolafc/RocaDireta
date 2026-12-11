import request from 'supertest'
import { describe, expect, it } from 'vitest'

import { cityKey, findCity } from '../src/domain/cities.js'
import { buildTestApp, CATEGORIES, validBuyer, validProducer } from './helpers.js'

describe('cidades (lista do IBGE)', () => {
  it('acha o nome oficial ignorando acento e maiúsculas', () => {
    expect(findCity('SP', 'sao paulo')).toBe('São Paulo')
    expect(findCity('MG', '  BELO   horizonte ')).toBe('Belo Horizonte')
    expect(cityKey('Ribeirão Preto')).toBe('ribeirao preto')
  })

  it('não aceita cidade de outra UF nem inventada', () => {
    expect(findCity('MG', 'Campinas')).toBeNull()
    expect(findCity('SP', 'Cidade Inventada')).toBeNull()
  })

  it('GET /locations/states/:uf/cities lista as cidades da UF, com cache', async () => {
    const { app } = buildTestApp()

    const res = await request(app).get('/locations/states/sp/cities')

    expect(res.status).toBe(200)
    expect(res.body.items).toContain('Campinas')
    expect(res.body.items).not.toContain('Belo Horizonte')
    expect(res.headers['cache-control']).toContain('max-age')
    expect((await request(app).get('/locations/states/XX/cities')).status).toBe(400)
  })
})

describe('cadastro com cidade da UF', () => {
  it('recusa cidade que não é da UF escolhida (400 no campo city)', async () => {
    const { app } = buildTestApp()

    const res = await request(app).post('/auth/register').send({ ...validBuyer, city: 'Belo Horizonte', state: 'SP' })

    expect(res.status).toBe(400)
    expect(res.body.error.details).toContainEqual({ path: 'city', message: 'Escolha uma cidade da UF selecionada.' })
  })

  it('grava o nome oficial da cidade', async () => {
    const { app } = buildTestApp()

    const res = await request(app).post('/auth/register').send({ ...validBuyer, city: 'ribeirao preto' })

    expect(res.status).toBe(201)
    expect(res.body.user.city).toBe('Ribeirão Preto')
  })
})

describe('PATCH /users/me (editar os próprios dados)', () => {
  async function setup() {
    const ctx = buildTestApp()
    const buyer = (await request(ctx.app).post('/auth/register').send(validBuyer)).body.token as string
    const producer = (await request(ctx.app).post('/auth/register').send(validProducer)).body.token as string
    const patch = (token: string | null, body: object) => {
      const req = request(ctx.app).patch('/users/me')
      return (token ? req.set({ Authorization: `Bearer ${token}` }) : req).send(body)
    }
    return { ...ctx, buyer, producer, patch }
  }

  it('comprador muda nome, telefone e cidade', async () => {
    const { buyer, patch } = await setup()

    const res = await patch(buyer, { name: 'Restaurante Novo', phone: '(31) 99999-0000', city: 'Contagem', state: 'MG' })

    expect(res.status).toBe(200)
    expect(res.body.user).toMatchObject({ name: 'Restaurante Novo', phone: '(31) 99999-0000', city: 'Contagem', state: 'MG' })
  })

  it('telefone vazio apaga o telefone', async () => {
    const { buyer, patch } = await setup()
    await patch(buyer, { phone: '(19) 98888-0000' })

    expect((await patch(buyer, { phone: '' })).body.user.phone).toBeNull()
  })

  it('produtor edita a propriedade; descrição vazia é apagada', async () => {
    const { producer, patch } = await setup()

    const res = await patch(producer, {
      producerProfile: {
        farmName: 'Sítio Novo Horizonte',
        description: 'Hortaliças sem veneno.',
        productionType: '',
        slogan: '  Do nosso quintal para a sua mesa  ',
      },
    })

    expect(res.status).toBe(200)
    expect(res.body.user.producerProfile).toEqual({
      farmName: 'Sítio Novo Horizonte',
      description: 'Hortaliças sem veneno.',
      productionType: null,
      slogan: 'Do nosso quintal para a sua mesa',
    })
  })

  it('mudar só a UF exige uma cidade dessa UF', async () => {
    const { buyer, patch } = await setup()

    const res = await patch(buyer, { state: 'MG' }) // a cidade atual (Campinas) é de SP

    expect(res.status).toBe(400)
    expect(res.body.error.details[0].path).toBe('city')
  })

  it.each([
    ['e-mail', { email: 'outro@exemplo.test' }],
    ['papel', { role: 'ADMIN' }],
    ['senha', { password: 'nova-senha-123' }],
    ['id de outro usuário', { id: '00000000-0000-4000-8000-000000000000' }],
    ['nada', {}],
  ])('recusa alterar %s por aqui (400)', async (_label, body) => {
    const { buyer, patch } = await setup()

    expect((await patch(buyer, body)).status).toBe(400)
  })

  it('comprador não ganha perfil de produtor (400) e sem login é 401', async () => {
    const { buyer, patch } = await setup()

    expect((await patch(buyer, { producerProfile: { farmName: 'Fazenda Falsa' } })).status).toBe(400)
    expect((await patch(null, { name: 'Alguém' })).status).toBe(401)
  })
})

describe('produto mostra quem vende, sem expor o nome completo', () => {
  it('traz primeiro nome, propriedade, tipo de produção e desde quando está na plataforma', async () => {
    const { app } = buildTestApp()
    const token = (await request(app).post('/auth/register').send(validProducer)).body.token as string
    const created = await request(app)
      .post('/products')
      .set({ Authorization: `Bearer ${token}` })
      .send({ name: 'Alface', categoryId: CATEGORIES.vegetables.id, quantity: '5', unit: 'BUNCH', price: '2.00', pickupAvailable: true })

    const res = await request(app).get(`/products/${created.body.product.id}`)

    expect(res.body.product.producer).toMatchObject({
      firstName: 'Maria',
      farmName: 'Sítio Boa Vista',
      productionType: 'orgânico',
      city: 'Atibaia',
      state: 'SP',
    })
    expect(res.body.product.producer.memberSince).toBeTruthy()
    const body = JSON.stringify(res.body)
    expect(body).not.toContain('Maria Produtora')
    expect(body).not.toContain(validProducer.email)
  })

  it('a apresentação editada pelo produtor aparece no produto já publicado', async () => {
    const { app } = buildTestApp()
    const token = (await request(app).post('/auth/register').send(validProducer)).body.token as string
    const auth = { Authorization: `Bearer ${token}` }
    const created = await request(app)
      .post('/products')
      .set(auth)
      .send({ name: 'Mel', categoryId: CATEGORIES.vegetables.id, quantity: '5', unit: 'UNIT', price: '30.00', pickupAvailable: true })
    await request(app).patch('/users/me').set(auth).send({ producerProfile: { description: 'Apicultura familiar.' } })

    const res = await request(app).get(`/products/${created.body.product.id}`)

    expect(res.body.product.producer.about).toBe('Apicultura familiar.')
  })

  it('catálogo filtra pela cidade do produtor (sem diferenciar acento)', async () => {
    const { app } = buildTestApp()
    const token = (await request(app).post('/auth/register').send(validProducer)).body.token as string
    await request(app)
      .post('/products')
      .set({ Authorization: `Bearer ${token}` })
      .send({ name: 'Couve', categoryId: CATEGORIES.vegetables.id, quantity: '5', unit: 'BUNCH', price: '2.00', pickupAvailable: true })

    expect((await request(app).get('/products?state=SP&city=atibaia')).body.items).toHaveLength(1)
    expect((await request(app).get('/products?state=SP&city=Campinas')).body.items).toHaveLength(0)
  })
})

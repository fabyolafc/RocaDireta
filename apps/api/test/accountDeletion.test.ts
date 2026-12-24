import request from 'supertest'
import { describe, expect, it } from 'vitest'

import { DELETED_NAME } from '../src/types/account.js'
import { openOrdersMessage, WRONG_PASSWORD_MESSAGE } from '../src/services/accountService.js'
import { buildTestApp, CATEGORIES, validBuyer, validProducer } from './helpers.js'

const validProduct = {
  name: 'Tomate italiano',
  categoryId: CATEGORIES.vegetables.id,
  quantity: '10',
  unit: 'KG',
  price: '6.50',
  deliveryAvailable: true,
  pickupAvailable: true,
}

const validDemand = {
  productName: 'Tomate italiano',
  categoryId: CATEGORIES.vegetables.id,
  quantity: '30',
  unit: 'KG',
  neededUntil: '2026-12-20',
  deliveryCity: 'Campinas',
  deliveryState: 'SP',
}

async function setup() {
  const ctx = buildTestApp()
  const register = async (body: object) => {
    const res = await request(ctx.app).post('/auth/register').send(body)
    return { token: res.body.token as string, id: res.body.user.id as string }
  }
  const buyer = await register({ ...validBuyer, phone: '(19) 99999-0000' })
  const producer = await register({ ...validProducer, phone: '(11) 98888-0000' })
  const as = (token: string) => ({ Authorization: `Bearer ${token}` })
  const product = (await request(ctx.app).post('/products').set(as(producer.token)).send(validProduct)).body
    .product as { id: string }

  const order = async () =>
    (
      await request(ctx.app)
        .post('/orders')
        .set(as(buyer.token))
        .send({ productId: product.id, quantity: '1', deliveryMethod: 'PICKUP' })
    ).body.order.id as string
  const move = (id: string, token: string, status: string) =>
    request(ctx.app).patch(`/orders/${id}/status`).set(as(token)).send({ status })
  const deleteAccount = (token: string, password: string | undefined) =>
    request(ctx.app).delete('/users/me').set(as(token)).send(password === undefined ? {} : { password })

  return { ...ctx, buyer, producer, as, product, order, move, deleteAccount }
}

describe('exportar os próprios dados', () => {
  it('devolve um JSON para baixar só com os dados da conta, sem a senha', async () => {
    const { app, producer, as } = await setup()
    const res = await request(app).get('/users/me/export').set(as(producer.token))

    expect(res.status).toBe(200)
    expect(res.headers['content-disposition']).toContain('attachment')
    expect(res.headers['cache-control']).toBe('no-store')
    expect(res.body.account).toMatchObject({ email: validProducer.email, role: 'PRODUCER', phone: '(11) 98888-0000' })
    expect(res.body.account.termsVersion).toBeTruthy()
    expect(res.body.producerProfile.farmName).toBe(validProducer.producerProfile.farmName)
    expect(res.body.products).toHaveLength(1)
    expect(res.body.products[0]).toMatchObject({ name: 'Tomate italiano', price: '6.50' })
    const text = JSON.stringify(res.body)
    expect(text).not.toContain('passwordHash')
    expect(text).not.toContain(validProducer.password)
    // Nada da outra pessoa cadastrada.
    expect(text).not.toContain(validBuyer.email)
  })

  it('exige login (401)', async () => {
    const { app } = await setup()
    expect((await request(app).get('/users/me/export')).status).toBe(401)
  })
})

describe('excluir a própria conta', () => {
  it('pede a senha: sem ela 400, errada 400 no campo, e nada é apagado', async () => {
    const { app, buyer, as, deleteAccount } = await setup()

    const missing = await deleteAccount(buyer.token, undefined)
    expect(missing.status).toBe(400)
    expect(missing.body.error.details).toContainEqual(expect.objectContaining({ path: 'password' }))

    const wrong = await deleteAccount(buyer.token, 'senha-errada-000')
    expect(wrong.status).toBe(400)
    expect(wrong.body.error.details).toContainEqual({ path: 'password', message: WRONG_PASSWORD_MESSAGE })

    expect((await request(app).get('/users/me').set(as(buyer.token))).status).toBe(200)
  })

  it('recusa enquanto houver pedido em andamento (409) e libera depois de concluído', async () => {
    const { buyer, producer, order, move, deleteAccount } = await setup()
    const id = await order()

    const pending = await deleteAccount(buyer.token, validBuyer.password)
    expect(pending.status).toBe(409)
    expect(pending.body.error.message).toBe(openOrdersMessage(1))
    // Vale para as duas partes.
    expect((await deleteAccount(producer.token, validProducer.password)).status).toBe(409)

    await move(id, producer.token, 'ACCEPTED')
    await move(id, producer.token, 'READY')
    expect((await deleteAccount(buyer.token, validBuyer.password)).status).toBe(409)
    await move(id, buyer.token, 'COMPLETED')

    expect((await deleteAccount(buyer.token, validBuyer.password)).status).toBe(204)
  })

  it('comprador: dados pessoais somem, demanda aberta é cancelada, token e login deixam de valer', async () => {
    const { app, buyer, as, users, demands, deleteAccount } = await setup()
    const demand = (await request(app).post('/demands').set(as(buyer.token)).send(validDemand)).body.demand as {
      id: string
    }

    expect((await deleteAccount(buyer.token, validBuyer.password)).status).toBe(204)

    const stored = users.all().find((u) => u.id === buyer.id)
    expect(stored).toMatchObject({ name: DELETED_NAME, phone: null, termsVersion: undefined })
    expect(stored?.email).not.toBe(validBuyer.email)
    expect(stored?.deletedAt).toBeInstanceOf(Date)
    expect(demands.all().find((d) => d.id === demand.id)?.status).toBe('CANCELLED')

    // O token que ainda não expirou não serve mais.
    expect((await request(app).get('/users/me').set(as(buyer.token))).status).toBe(401)
    expect((await request(app).get('/users/me/export').set(as(buyer.token))).status).toBe(401)
    // Nem a senha, nem o e-mail antigo.
    const login = await request(app).post('/auth/login').send({ email: validBuyer.email, password: validBuyer.password })
    expect(login.status).toBe(401)
  })

  it('pedido concluído continua para a outra parte, com "Conta excluída" e sem contato', async () => {
    const { app, buyer, producer, as, order, move, deleteAccount } = await setup()
    const id = await order()
    await move(id, producer.token, 'ACCEPTED')
    await move(id, producer.token, 'READY')
    await move(id, buyer.token, 'COMPLETED')
    expect((await request(app).get(`/orders/${id}`).set(as(producer.token))).body.order.contact).toBeDefined()

    await deleteAccount(buyer.token, validBuyer.password)

    const res = await request(app).get(`/orders/${id}`).set(as(producer.token))
    expect(res.status).toBe(200)
    expect(res.body.order.contact).toBeUndefined()
    expect(JSON.stringify(res.body)).not.toContain(validBuyer.email)
    expect(JSON.stringify(res.body)).not.toContain(validBuyer.name)
  })

  it('o e-mail fica livre para um cadastro novo', async () => {
    const { app, buyer, deleteAccount } = await setup()
    await deleteAccount(buyer.token, validBuyer.password)
    expect((await request(app).post('/auth/register').send(validBuyer)).status).toBe(201)
  })

  it('produtor: anúncios saem do catálogo, perfil público some, oferta pendente é retirada', async () => {
    const { app, buyer, producer, as, product, products, demands, deleteAccount } = await setup()
    const demand = (await request(app).post('/demands').set(as(buyer.token)).send(validDemand)).body.demand as {
      id: string
    }
    const offer = await request(app)
      .post(`/demands/${demand.id}/interests`)
      .set(as(producer.token))
      .send({ quantityOffered: '30', priceOffered: '5.50' })
    expect(offer.status).toBe(201)
    await request(app).post(`/favorites/${producer.id}`).set(as(buyer.token))

    expect((await deleteAccount(producer.token, validProducer.password)).status).toBe(204)

    expect(products.all().find((p) => p.id === product.id)?.status).toBe('INACTIVE')
    expect((await request(app).get('/products')).body.items).toHaveLength(0)
    expect((await request(app).get(`/producers/${producer.id}`)).status).toBe(404)
    expect(demands.interestsRaw()[0]?.status).toBe('WITHDRAWN')
    expect((await request(app).get('/favorites').set(as(buyer.token))).body.items).toHaveLength(0)
  })
})

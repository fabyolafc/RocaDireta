import request from 'supertest'
import { describe, expect, it } from 'vitest'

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

async function setup(options: Parameters<typeof buildTestApp>[0] = {}) {
  const ctx = buildTestApp(options)
  const register = async (body: object) => (await request(ctx.app).post('/auth/register').send(body)).body.token as string
  const buyer = await register({ ...validBuyer, phone: '(19) 99999-0000' })
  const otherBuyer = await register({ ...validBuyer, email: 'mercado@exemplo.test' })
  const producer = await register({ ...validProducer, phone: '(11) 98888-0000' })
  const producer2 = await register({
    ...validProducer,
    email: 'joao@outrositio.test',
    producerProfile: { farmName: 'Fazenda Outro' },
  })
  const as = (token: string) => ({ Authorization: `Bearer ${token}` })

  const product = (await request(ctx.app).post('/products').set(as(producer)).send(validProduct)).body.product as {
    id: string
  }
  const order = (body: object, token = buyer) => request(ctx.app).post('/orders').set(as(token)).send(body)
  const status = (id: string, token: string, body: object) =>
    request(ctx.app).patch(`/orders/${id}/status`).set(as(token)).send(body)
  const get = (id: string, token: string) => request(ctx.app).get(`/orders/${id}`).set(as(token))
  const stock = async () => (await request(ctx.app).get(`/products/${product.id}`)).body.product.quantity as string

  return { ...ctx, buyer, otherBuyer, producer, producer2, as, product, order, status, get, stock }
}

/** Relógio controlado e um atalho para deixar um pedido de 1 kg pronto. */
async function setupReady() {
  const clock = { now: new Date('2026-12-11T12:00:00Z') }
  const ctx = await setup({ now: () => clock.now })
  const ready = async (): Promise<string> => {
    const { id } = (await ctx.order({ productId: ctx.product.id, quantity: '1', deliveryMethod: 'PICKUP' })).body.order
    for (const status of ['ACCEPTED', 'READY']) {
      expect((await ctx.status(id, ctx.producer, { status })).status).toBe(200)
    }
    return id
  }
  const notReceived = (id: string, token: string, body: object) =>
    request(ctx.app).post(`/orders/${id}/not-received`).set(ctx.as(token)).send(body)
  return { ...ctx, clock, ready, notReceived }
}

describe('POST /orders (pelo catálogo)', () => {
  it('cria pedido PENDING com preço e total calculados no servidor', async () => {
    const { order, product } = await setup()

    const res = await order({ productId: product.id, quantity: '2,5', deliveryMethod: 'PICKUP' })

    expect(res.status).toBe(201)
    expect(res.body.order).toMatchObject({
      status: 'PENDING',
      productName: 'Tomate italiano',
      quantity: '2.5',
      unitPrice: '6.50',
      totalPrice: '16.25',
      myRole: 'BUYER',
      allowedTransitions: ['CANCELLED'],
    })
    expect(res.body.order).not.toHaveProperty('buyerId')
    expect(res.body.order.events).toEqual([expect.objectContaining({ status: 'PENDING', actor: 'BUYER' })])
    // Contato só depois do aceite.
    expect(res.body.order).not.toHaveProperty('contact')
  })

  it('ignora preço e total enviados pelo cliente (campos recusados)', async () => {
    const { order, product } = await setup()

    const res = await order({
      productId: product.id,
      quantity: '1',
      deliveryMethod: 'PICKUP',
      unitPrice: '0.01',
      totalPrice: '0.01',
    })

    expect(res.status).toBe(400)
  })

  it('recusa quantidade acima do estoque', async () => {
    const { order, product } = await setup()

    const res = await order({ productId: product.id, quantity: '10.001', deliveryMethod: 'PICKUP' })

    expect(res.status).toBe(400)
    expect(res.body.error.details).toContainEqual(expect.objectContaining({ path: 'quantity' }))
  })

  it('recusa pedido cujo total arredonda para R$ 0,00 (seria 500 no banco)', async () => {
    const { app, as, producer, order } = await setup()
    const cheap = (
      await request(app)
        .post('/products')
        .set(as(producer))
        .send({ ...validProduct, price: '1.00' })
    ).body.product

    // 0,001 × R$ 1,00 = R$ 0,001 → arredonda para R$ 0,00.
    const res = await order({ productId: cheap.id, quantity: '0.001', deliveryMethod: 'PICKUP' })

    expect(res.status).toBe(400)
    expect(res.body.error.details).toContainEqual(expect.objectContaining({ path: 'quantity' }))
  })

  it('recusa entrega quando o produto só tem retirada', async () => {
    const { app, as, producer, order } = await setup()
    const pickupOnly = (
      await request(app)
        .post('/products')
        .set(as(producer))
        .send({ ...validProduct, deliveryAvailable: false })
    ).body.product

    const res = await order({ productId: pickupOnly.id, quantity: '1', deliveryMethod: 'DELIVERY' })

    expect(res.status).toBe(400)
    expect(res.body.error.details).toContainEqual(expect.objectContaining({ path: 'deliveryMethod' }))
  })

  it('produto desativado não recebe pedido (404)', async () => {
    const { app, as, producer, order, product } = await setup()
    await request(app).delete(`/products/${product.id}`).set(as(producer))

    expect((await order({ productId: product.id, quantity: '1', deliveryMethod: 'PICKUP' })).status).toBe(404)
  })

  it('produtor não cria pedido (403)', async () => {
    const { order, product, producer2 } = await setup()

    expect((await order({ productId: product.id, quantity: '1', deliveryMethod: 'PICKUP' }, producer2)).status).toBe(403)
  })
})

describe('acesso ao pedido', () => {
  it('só comprador e produtor do pedido o veem; os demais recebem 404', async () => {
    const { order, product, get, buyer, producer, otherBuyer, producer2 } = await setup()
    const { id } = (await order({ productId: product.id, quantity: '1', deliveryMethod: 'PICKUP' })).body.order

    expect((await get(id, buyer)).status).toBe(200)
    const asProducer = await get(id, producer)
    expect(asProducer.status).toBe(200)
    expect(asProducer.body.order).toMatchObject({ myRole: 'PRODUCER', allowedTransitions: ['ACCEPTED', 'REJECTED'] })
    expect((await get(id, otherBuyer)).status).toBe(404)
    expect((await get(id, producer2)).status).toBe(404)
  })

  it('lista: comprador vê os que fez, produtor os que recebeu, outros nada', async () => {
    const { app, as, order, product, buyer, producer, producer2 } = await setup()
    await order({ productId: product.id, quantity: '1', deliveryMethod: 'PICKUP' })

    const list = async (token: string) => (await request(app).get('/orders').set(as(token))).body.total
    expect(await list(buyer)).toBe(1)
    expect(await list(producer)).toBe(1)
    expect(await list(producer2)).toBe(0)
  })

  it('pedido de outra pessoa não muda de status (404)', async () => {
    const { order, product, status, producer2 } = await setup()
    const { id } = (await order({ productId: product.id, quantity: '1', deliveryMethod: 'PICKUP' })).body.order

    expect((await status(id, producer2, { status: 'ACCEPTED' })).status).toBe(404)
  })
})

describe('PATCH /orders/:id/status', () => {
  it('fluxo completo: aceite baixa o estoque, contato liberado, pronto, concluído', async () => {
    const { order, product, status, buyer, producer, stock } = await setup()
    const { id } = (await order({ productId: product.id, quantity: '4', deliveryMethod: 'PICKUP' })).body.order

    const accepted = await status(id, producer, { status: 'ACCEPTED', note: 'Separo amanhã.' })
    expect(accepted.status).toBe(200)
    expect(await stock()).toBe('6')
    expect(accepted.body.order.contact).toMatchObject({ email: validBuyer.email })

    expect((await status(id, producer, { status: 'READY' })).status).toBe(200)
    const done = await status(id, buyer, { status: 'COMPLETED' })
    expect(done.body.order.status).toBe('COMPLETED')
    expect(done.body.order.events.map((e: { status: string }) => e.status)).toEqual([
      'PENDING',
      'ACCEPTED',
      'READY',
      'COMPLETED',
    ])
    expect(done.body.order.events[1]).toMatchObject({ actor: 'PRODUCER', note: 'Separo amanhã.' })
    expect(done.body.order.allowedTransitions).toEqual([])
  })

  it('produtor só conclui 7 dias depois de marcar como pronto (409 antes disso)', async () => {
    const { ready, status, get, producer, buyer, clock } = await setupReady()
    const id = await ready()

    const early = await status(id, producer, { status: 'COMPLETED' })
    expect(early.status).toBe(409)
    expect(early.body.error.message).toContain('a partir de 18/12/2026')
    const seen = (await get(id, buyer)).body.order
    expect(seen).toMatchObject({ status: 'READY', producerCanCompleteAt: '2026-12-18T12:00:00.000Z' })
    expect(seen).not.toHaveProperty('readyAt')

    clock.now = new Date('2026-12-18T11:59:59Z')
    expect((await status(id, producer, { status: 'COMPLETED' })).status).toBe(409)
    clock.now = new Date('2026-12-18T12:00:00Z')
    expect((await get(id, producer)).body.order.allowedTransitions).toEqual(['COMPLETED', 'CANCELLED'])
    expect((await status(id, producer, { status: 'COMPLETED' })).body.order.status).toBe('COMPLETED')
  })

  it('"não recebi" fica no histórico e impede o produtor de concluir, mesmo depois do prazo', async () => {
    const { ready, status, notReceived, get, producer, buyer, clock } = await setupReady()
    const id = await ready()

    const res = await notReceived(id, buyer, { note: 'Ninguém apareceu' })
    expect(res.status).toBe(200)
    expect(res.body.order).toMatchObject({ status: 'READY', notReceivedAt: '2026-12-11T12:00:00.000Z', producerCanCompleteAt: null })
    expect((await notReceived(id, buyer, {})).status).toBe(409)

    clock.now = new Date('2027-01-31T12:00:00Z')
    const seen = (await get(id, producer)).body.order
    expect(seen.events.at(-1)).toMatchObject({ actor: 'BUYER', notReceived: true, note: 'Ninguém apareceu' })
    expect(seen.allowedTransitions).toEqual(['CANCELLED'])
    const blocked = await status(id, producer, { status: 'COMPLETED' })
    expect(blocked.status).toBe(409)
    expect(blocked.body.error.message).toContain('não recebeu')

    // Quando receber, o comprador ainda confirma.
    expect((await status(id, buyer, { status: 'COMPLETED' })).body.order.status).toBe('COMPLETED')
  })

  it('depois do "não recebi", cancelar devolve o estoque', async () => {
    const { ready, status, notReceived, producer, buyer, stock } = await setupReady()
    const id = await ready()
    await notReceived(id, buyer, {})
    expect(await stock()).toBe('9')
    expect((await status(id, producer, { status: 'CANCELLED' })).status).toBe(200)
    expect(await stock()).toBe('10')
  })

  it('"não recebi" é só do comprador do pedido e só com ele pronto', async () => {
    const { ready, notReceived, order, product, producer, buyer, otherBuyer } = await setupReady()
    const pending = (await order({ productId: product.id, quantity: '1', deliveryMethod: 'PICKUP' })).body.order.id
    expect((await notReceived(pending, buyer, {})).status).toBe(409)
    const id = await ready()
    expect((await notReceived(id, producer, {})).status).toBe(403)
    expect((await notReceived(id, otherBuyer, {})).status).toBe(404)
    expect((await notReceived(id, buyer, { note: 'x'.repeat(501) })).status).toBe(400)
    // Nenhuma das tentativas recusadas registrou o aviso.
    expect((await notReceived(id, buyer, {})).status).toBe(200)
  })

  it('comprador não aceita o próprio pedido (403)', async () => {
    const { order, product, status, buyer } = await setup()
    const { id } = (await order({ productId: product.id, quantity: '1', deliveryMethod: 'PICKUP' })).body.order

    expect((await status(id, buyer, { status: 'ACCEPTED' })).status).toBe(403)
  })

  it('não pula etapas: PENDING → READY é 409', async () => {
    const { order, product, status, producer } = await setup()
    const { id } = (await order({ productId: product.id, quantity: '1', deliveryMethod: 'PICKUP' })).body.order

    expect((await status(id, producer, { status: 'READY' })).status).toBe(409)
  })

  it('não vende além do estoque: o segundo aceite falha se o primeiro esgotou', async () => {
    const { order, product, status, producer, otherBuyer, stock } = await setup()
    const first = (await order({ productId: product.id, quantity: '8', deliveryMethod: 'PICKUP' })).body.order
    const second = (await order({ productId: product.id, quantity: '5', deliveryMethod: 'PICKUP' }, otherBuyer)).body
      .order

    expect((await status(first.id, producer, { status: 'ACCEPTED' })).status).toBe(200)
    const res = await status(second.id, producer, { status: 'ACCEPTED' })

    expect(res.status).toBe(409)
    expect(await stock()).toBe('2')
    // O pedido recusado por estoque continua pendente.
    expect((await status(second.id, producer, { status: 'REJECTED' })).status).toBe(200)
  })

  it('cancelar depois do aceite devolve o estoque; antes do aceite não mexe', async () => {
    const { order, product, status, buyer, producer, stock } = await setup()
    const a = (await order({ productId: product.id, quantity: '3', deliveryMethod: 'PICKUP' })).body.order
    const b = (await order({ productId: product.id, quantity: '2', deliveryMethod: 'PICKUP' })).body.order

    await status(a.id, producer, { status: 'ACCEPTED' })
    expect(await stock()).toBe('7')
    await status(a.id, buyer, { status: 'CANCELLED' })
    expect(await stock()).toBe('10')

    await status(b.id, buyer, { status: 'CANCELLED' })
    expect(await stock()).toBe('10')
  })

  it('status final não muda mais (409)', async () => {
    const { order, product, status, buyer } = await setup()
    const { id } = (await order({ productId: product.id, quantity: '1', deliveryMethod: 'PICKUP' })).body.order
    await status(id, buyer, { status: 'CANCELLED' })

    expect((await status(id, buyer, { status: 'CANCELLED' })).status).toBe(409)
  })
})

describe('pedido a partir de oferta aceita', () => {
  async function acceptedOffer() {
    const ctx = await setup()
    const { app, as, buyer, producer } = ctx
    const demand = (
      await request(app)
        .post('/demands')
        .set(as(buyer))
        .send({
          productName: 'Tomate',
          quantity: '30',
          unit: 'KG',
          neededUntil: '2026-12-20',
          deliveryCity: 'Campinas',
          deliveryState: 'SP',
        })
    ).body.demand
    const interest = (
      await request(app)
        .post(`/demands/${demand.id}/interests`)
        .set(as(producer))
        .send({ quantityOffered: '30', priceOffered: '5.55' })
    ).body.interest
    return { ...ctx, demand, interest }
  }

  it('oferta pendente não vira pedido (409)', async () => {
    const { order, interest } = await acceptedOffer()

    expect((await order({ interestId: interest.id, deliveryMethod: 'DELIVERY' })).status).toBe(409)
  })

  it('cria pedido ACCEPTED com os valores da oferta; não duplica', async () => {
    const { app, as, buyer, order, interest, demand, stock } = await acceptedOffer()
    await request(app).patch(`/interests/${interest.id}`).set(as(buyer)).send({ status: 'ACCEPTED' })

    const res = await order({ interestId: interest.id, deliveryMethod: 'DELIVERY' })

    expect(res.status).toBe(201)
    expect(res.body.order).toMatchObject({
      status: 'ACCEPTED',
      quantity: '30',
      unitPrice: '5.55',
      totalPrice: '166.50',
      demandId: demand.id,
    })
    // Pedido de oferta não mexe no estoque do catálogo.
    expect(await stock()).toBe('10')
    expect((await order({ interestId: interest.id, deliveryMethod: 'DELIVERY' })).status).toBe(409)

    const filtered = await request(app).get(`/orders?interestId=${interest.id}`).set(as(buyer))
    expect(filtered.body.total).toBe(1)
  })

  it('outro comprador não cria pedido com oferta alheia (404)', async () => {
    const { app, as, buyer, otherBuyer, order, interest } = await acceptedOffer()
    await request(app).patch(`/interests/${interest.id}`).set(as(buyer)).send({ status: 'ACCEPTED' })

    expect((await order({ interestId: interest.id, deliveryMethod: 'DELIVERY' }, otherBuyer)).status).toBe(404)
  })
})

import request from 'supertest'
import { describe, expect, it } from 'vitest'

import { buildTestApp, CATEGORIES, TEST_TODAY, validBuyer, validProducer } from './helpers.js'

const validDemand = {
  productName: 'Tomate italiano',
  categoryId: CATEGORIES.vegetables.id,
  quantity: '30',
  unit: 'KG',
  maxPrice: '6,00',
  neededUntil: '2026-12-20',
  frequency: 'WEEKLY',
  deliveryCity: 'Campinas',
  deliveryState: 'SP',
} as const

const validOffer = { quantityOffered: '30', priceOffered: '5.50', message: 'Colho na quinta.' }

async function setup(options: { today?: () => string } = {}) {
  const ctx = buildTestApp(options)
  const register = async (body: object) => {
    const res = await request(ctx.app).post('/auth/register').send(body)
    return res.body.token as string
  }
  const buyer = await register({ ...validBuyer, phone: '(19) 99999-0000' })
  const otherBuyer = await register({ ...validBuyer, email: 'mercado@exemplo.test' })
  const producer = await register({ ...validProducer, phone: '(11) 98888-0000' })
  const producer2 = await register({
    ...validProducer,
    email: 'joao@outrositio.test',
    producerProfile: { farmName: 'Fazenda Outro' },
  })

  const as = (token: string) => ({ Authorization: `Bearer ${token}` })
  const createDemand = (body: object = validDemand, token = buyer) =>
    request(ctx.app).post('/demands').set(as(token)).send(body)
  const offer = (demandId: string, token = producer, body: object = validOffer) =>
    request(ctx.app).post(`/demands/${demandId}/interests`).set(as(token)).send(body)
  const patchInterest = (id: string, token: string, body: object) =>
    request(ctx.app).patch(`/interests/${id}`).set(as(token)).send(body)

  return { ...ctx, buyer, otherBuyer, producer, producer2, as, createDemand, offer, patchInterest }
}

describe('POST /demands', () => {
  it('comprador publica demanda; resposta não expõe o comprador', async () => {
    const { createDemand } = await setup()

    const res = await createDemand()

    expect(res.status).toBe(201)
    expect(res.body.demand).toMatchObject({
      productName: 'Tomate italiano',
      maxPrice: '6.00',
      status: 'OPEN',
      expired: false,
      offerCount: 0,
    })
    expect(res.body.demand).not.toHaveProperty('buyerId')
  })

  it('produtor não publica demanda (403)', async () => {
    const { createDemand, producer } = await setup()

    expect((await createDemand(validDemand, producer)).status).toBe(403)
  })

  it.each(['sao paulo', 'SÃO  PAULO', 'São Paulo'])('grava o nome oficial da cidade para "%s"', async (deliveryCity) => {
    const { createDemand } = await setup()

    const res = await createDemand({ ...validDemand, deliveryCity })

    expect(res.status).toBe(201)
    expect(res.body.demand.deliveryCity).toBe('São Paulo')
  })

  it('recusa cidade que não é da UF, ao criar e ao editar', async () => {
    const { app, createDemand, buyer, as } = await setup()

    const created = await createDemand({ ...validDemand, deliveryCity: 'Betim' })
    expect(created.status).toBe(400)
    expect(created.body.error.details).toContainEqual(expect.objectContaining({ path: 'deliveryCity' }))

    const { id } = (await createDemand()).body.demand
    const patch = (body: object) => request(app).patch(`/demands/${id}`).set(as(buyer)).send(body)
    // Trocar só a UF deixaria "Campinas–MG".
    expect((await patch({ deliveryState: 'MG' })).status).toBe(400)
    const moved = await patch({ deliveryState: 'MG', deliveryCity: 'uberlandia' })
    expect(moved.status).toBe(200)
    expect(moved.body.demand).toMatchObject({ deliveryCity: 'Uberlândia', deliveryState: 'MG' })
  })

  it('recusa data limite no passado', async () => {
    const { createDemand } = await setup()

    const res = await createDemand({ ...validDemand, neededUntil: '2026-12-10' })

    expect(res.status).toBe(400)
    expect(res.body.error.details).toContainEqual(expect.objectContaining({ path: 'neededUntil' }))
  })

  it('aceita demanda sem preço máximo (fica null, não "dentro do limite")', async () => {
    const { createDemand } = await setup()
    const { maxPrice: _omit, ...withoutMax } = validDemand

    const res = await createDemand(withoutMax)

    expect(res.status).toBe(201)
    expect(res.body.demand.maxPrice).toBeNull()
  })
})

describe('GET /demands', () => {
  it('exige login', async () => {
    const { app } = await setup()

    expect((await request(app).get('/demands')).status).toBe(401)
  })

  it('lista só abertas e no prazo', async () => {
    const { app, as, producer, buyer, createDemand } = await setup()
    await createDemand()
    const cancelled = (await createDemand({ ...validDemand, productName: 'Cebola' })).body.demand
    await request(app).delete(`/demands/${cancelled.id}`).set(as(buyer))
    await createDemand({ ...validDemand, productName: 'Alho', neededUntil: TEST_TODAY })

    const res = await request(app).get('/demands').set(as(producer))

    expect(res.body.items.map((d: { productName: string }) => d.productName)).toEqual([
      'Alho',
      'Tomate italiano',
    ])
  })

  it('some da lista no dia seguinte ao prazo', async () => {
    let today = TEST_TODAY
    const { app, as, producer, createDemand } = await setup({ today: () => today })
    await createDemand({ ...validDemand, neededUntil: TEST_TODAY })

    today = '2026-12-12'
    const res = await request(app).get('/demands').set(as(producer))

    expect(res.body.total).toBe(0)
  })
})

describe('ofertas', () => {
  it('produtor oferta; outro produtor não vê a oferta; o comprador vê todas', async () => {
    const { app, as, createDemand, offer, producer, producer2, buyer } = await setup()
    const demand = (await createDemand()).body.demand
    await offer(demand.id, producer)
    await offer(demand.id, producer2, { ...validOffer, priceOffered: '5' })

    const asProducer2 = await request(app).get(`/demands/${demand.id}`).set(as(producer2))
    const asBuyer = await request(app).get(`/demands/${demand.id}`).set(as(buyer))

    expect(asProducer2.body.myInterest).toMatchObject({ priceOffered: '5.00' })
    expect(asProducer2.body).not.toHaveProperty('interests')
    expect(JSON.stringify(asProducer2.body)).not.toContain('5.50')
    expect(asBuyer.body.isOwner).toBe(true)
    expect(asBuyer.body.interests).toHaveLength(2)
    expect(asBuyer.body.demand.offerCount).toBe(2)
  })

  it('não revela contato antes do aceite', async () => {
    const { app, as, createDemand, offer, buyer } = await setup()
    const demand = (await createDemand()).body.demand
    await offer(demand.id)

    const res = await request(app).get(`/demands/${demand.id}/interests`).set(as(buyer))

    expect(res.body.items[0]).not.toHaveProperty('contact')
    expect(JSON.stringify(res.body)).not.toContain(validProducer.email)
  })

  it('recusa segunda oferta do mesmo produtor (409)', async () => {
    const { createDemand, offer } = await setup()
    const demand = (await createDemand()).body.demand
    await offer(demand.id)

    expect((await offer(demand.id)).status).toBe(409)
  })

  it('recusa quantidade acima do pedido', async () => {
    const { createDemand, offer } = await setup()
    const demand = (await createDemand()).body.demand

    const res = await offer(demand.id, undefined, { ...validOffer, quantityOffered: '30.001' })

    expect(res.status).toBe(400)
    expect(res.body.error.details).toContainEqual(expect.objectContaining({ path: 'quantityOffered' }))
  })

  it('aceita preço acima do máximo (negociação) — a decisão é do comprador', async () => {
    const { createDemand, offer } = await setup()
    const demand = (await createDemand()).body.demand

    expect((await offer(demand.id, undefined, { ...validOffer, priceOffered: '7' })).status).toBe(201)
  })

  it('comprador não oferta (403) e demanda cancelada não recebe oferta (409)', async () => {
    const { app, as, createDemand, offer, buyer, otherBuyer } = await setup()
    const demand = (await createDemand()).body.demand

    expect((await offer(demand.id, otherBuyer)).status).toBe(403)
    await request(app).delete(`/demands/${demand.id}`).set(as(buyer))
    expect((await offer(demand.id)).status).toBe(409)
  })

  it('demanda vencida não recebe oferta', async () => {
    let today = TEST_TODAY
    const { createDemand, offer } = await setup({ today: () => today })
    const demand = (await createDemand({ ...validDemand, neededUntil: TEST_TODAY })).body.demand

    today = '2026-12-12'

    expect((await offer(demand.id)).status).toBe(409)
  })

  it('recusa productId de produto de outro produtor', async () => {
    const { app, as, createDemand, offer, producer2 } = await setup()
    const demand = (await createDemand()).body.demand
    const otherProduct = await request(app)
      .post('/products')
      .set(as(producer2))
      .send({
        name: 'Tomate',
        categoryId: CATEGORIES.vegetables.id,
        quantity: '10',
        unit: 'KG',
        price: '5',
      })

    const res = await offer(demand.id, undefined, { ...validOffer, productId: otherProduct.body.product.id })

    expect(res.status).toBe(400)
    expect(res.body.error.details).toContainEqual(expect.objectContaining({ path: 'productId' }))
  })

  it('oferta retirada pode ser reenviada', async () => {
    const { createDemand, offer, patchInterest, producer } = await setup()
    const demand = (await createDemand()).body.demand
    const first = (await offer(demand.id)).body.interest
    await patchInterest(first.id, producer, { status: 'WITHDRAWN' })

    const again = await offer(demand.id, producer, { ...validOffer, priceOffered: '5.20' })

    expect(again.status).toBe(201)
    expect(again.body.interest).toMatchObject({ id: first.id, status: 'PENDING', priceOffered: '5.20' })
  })
})

describe('PATCH /interests/:id', () => {
  it('aceite fecha a demanda, recusa as outras e libera contato só entre as partes', async () => {
    const { app, as, createDemand, offer, patchInterest, buyer, producer, producer2 } = await setup()
    const demand = (await createDemand()).body.demand
    const chosen = (await offer(demand.id, producer)).body.interest
    const other = (await offer(demand.id, producer2)).body.interest

    const res = await patchInterest(chosen.id, buyer, {
      status: 'ACCEPTED',
      expectedUpdatedAt: chosen.updatedAt,
    })

    expect(res.status).toBe(200)
    expect(res.body.interest.status).toBe('ACCEPTED')
    expect(res.body.interest.contact).toMatchObject({
      email: validProducer.email,
      phone: '(11) 98888-0000',
    })

    const detail = await request(app).get(`/demands/${demand.id}`).set(as(buyer))
    expect(detail.body.demand.status).toBe('CLOSED')
    const otherAfter = detail.body.interests.find((i: { id: string }) => i.id === other.id)
    expect(otherAfter.status).toBe('REJECTED')
    expect(otherAfter).not.toHaveProperty('contact')

    // O produtor escolhido vê o contato do comprador; o recusado não vê nada.
    const mine = await request(app).get('/interests/mine').set(as(producer))
    expect(mine.body.items[0].contact).toMatchObject({ email: validBuyer.email })
    const rejected = await request(app).get('/interests/mine').set(as(producer2))
    expect(rejected.body.items[0]).not.toHaveProperty('contact')
  })

  it('recusa aceite se a oferta foi editada depois que o comprador a viu (409)', async () => {
    const { createDemand, offer, patchInterest, buyer, producer } = await setup()
    const demand = (await createDemand()).body.demand
    const seen = (await offer(demand.id)).body.interest
    await patchInterest(seen.id, producer, { priceOffered: '9.90' })

    const res = await patchInterest(seen.id, buyer, { status: 'ACCEPTED', expectedUpdatedAt: seen.updatedAt })

    expect(res.status).toBe(409)
  })

  it('segundo aceite na mesma demanda falha (409)', async () => {
    const { createDemand, offer, patchInterest, buyer, producer, producer2 } = await setup()
    const demand = (await createDemand()).body.demand
    const a = (await offer(demand.id, producer)).body.interest
    const b = (await offer(demand.id, producer2)).body.interest

    const [first, second] = await Promise.all([
      patchInterest(a.id, buyer, { status: 'ACCEPTED' }),
      patchInterest(b.id, buyer, { status: 'ACCEPTED' }),
    ])

    expect([first.status, second.status].sort()).toEqual([200, 409])
  })

  it('produtor não aceita a própria oferta (403)', async () => {
    const { createDemand, offer, patchInterest, producer } = await setup()
    const demand = (await createDemand()).body.demand
    const mine = (await offer(demand.id)).body.interest

    expect((await patchInterest(mine.id, producer, { status: 'ACCEPTED' })).status).toBe(403)
  })

  it('comprador não edita valores da oferta (403)', async () => {
    const { createDemand, offer, patchInterest, buyer } = await setup()
    const demand = (await createDemand()).body.demand
    const mine = (await offer(demand.id)).body.interest

    expect((await patchInterest(mine.id, buyer, { priceOffered: '1' })).status).toBe(403)
  })

  it('quem não é parte recebe 404 (comprador e produtor alheios)', async () => {
    const { createDemand, offer, patchInterest, otherBuyer, producer2 } = await setup()
    const demand = (await createDemand()).body.demand
    const mine = (await offer(demand.id)).body.interest

    expect((await patchInterest(mine.id, otherBuyer, { status: 'REJECTED' })).status).toBe(404)
    expect((await patchInterest(mine.id, producer2, { status: 'WITHDRAWN' })).status).toBe(404)
  })

  it('oferta aceita não pode ser retirada nem editada', async () => {
    const { createDemand, offer, patchInterest, buyer, producer } = await setup()
    const demand = (await createDemand()).body.demand
    const mine = (await offer(demand.id)).body.interest
    await patchInterest(mine.id, buyer, { status: 'ACCEPTED' })

    expect((await patchInterest(mine.id, producer, { status: 'WITHDRAWN' })).status).toBe(409)
    expect((await patchInterest(mine.id, producer, { priceOffered: '1' })).status).toBe(409)
  })

  it('recusa misturar mudança de status com edição de valores', async () => {
    const { createDemand, offer, patchInterest, buyer } = await setup()
    const demand = (await createDemand()).body.demand
    const mine = (await offer(demand.id)).body.interest

    expect((await patchInterest(mine.id, buyer, { status: 'ACCEPTED', priceOffered: '1' })).status).toBe(400)
  })
})

describe('gestão da demanda pelo comprador', () => {
  it('outro comprador não vê ofertas nem edita (404)', async () => {
    const { app, as, createDemand, otherBuyer } = await setup()
    const demand = (await createDemand()).body.demand

    expect((await request(app).get(`/demands/${demand.id}/interests`).set(as(otherBuyer))).status).toBe(404)
    expect(
      (await request(app).patch(`/demands/${demand.id}`).set(as(otherBuyer)).send({ quantity: '1' })).status,
    ).toBe(404)
    expect((await request(app).delete(`/demands/${demand.id}`).set(as(otherBuyer))).status).toBe(404)
  })

  it('encerrar manualmente recusa as ofertas pendentes', async () => {
    const { app, as, createDemand, offer, buyer, producer } = await setup()
    const demand = (await createDemand()).body.demand
    await offer(demand.id)

    const res = await request(app).patch(`/demands/${demand.id}`).set(as(buyer)).send({ status: 'CLOSED' })

    expect(res.status).toBe(200)
    expect(res.body.demand.status).toBe('CLOSED')
    const mine = await request(app).get('/interests/mine').set(as(producer))
    expect(mine.body.items[0].status).toBe('REJECTED')
  })

  it('demanda encerrada não pode ser reaberta, editada ou cancelada (409)', async () => {
    const { app, as, createDemand, buyer } = await setup()
    const demand = (await createDemand()).body.demand
    const url = `/demands/${demand.id}`
    await request(app).delete(url).set(as(buyer))

    expect((await request(app).patch(url).set(as(buyer)).send({ status: 'CLOSED' })).status).toBe(409)
    expect((await request(app).patch(url).set(as(buyer)).send({ quantity: '5' })).status).toBe(409)
    expect((await request(app).delete(url).set(as(buyer))).status).toBe(409)
  })

  it('demanda encerrada some para produtores que não ofertaram (404)', async () => {
    const { app, as, createDemand, buyer, producer } = await setup()
    const demand = (await createDemand()).body.demand
    await request(app).delete(`/demands/${demand.id}`).set(as(buyer))

    expect((await request(app).get(`/demands/${demand.id}`).set(as(producer))).status).toBe(404)
  })
})

import { randomUUID } from 'node:crypto'

import request from 'supertest'
import { afterAll, describe, expect, it } from 'vitest'

import { buildPrismaApp } from './prismaApp.js'

const { app, prisma, as, newBuyer, newProducer } = buildPrismaApp()
afterAll(() => prisma.$disconnect())

const nextWeek = () => new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10)

async function newDemand(buyer: string, overrides: object = {}): Promise<{ id: string; deliveryCity: string }> {
  const res = await request(app)
    .post('/demands')
    .set(as(buyer))
    .send({
      productName: 'Tomate',
      quantity: '30',
      unit: 'KG',
      neededUntil: nextWeek(),
      deliveryCity: 'Campinas',
      deliveryState: 'SP',
      ...overrides,
    })
  expect(res.status, JSON.stringify(res.body)).toBe(201)
  return res.body.demand
}

async function newOffer(demandId: string): Promise<string> {
  const res = await request(app)
    .post(`/demands/${demandId}/interests`)
    .set(as(await newProducer()))
    .send({ quantityOffered: '30', priceOffered: '5.50' })
  expect(res.status, JSON.stringify(res.body)).toBe(201)
  return res.body.interest.id
}

describe('demandas no PostgreSQL', () => {
  it('dois aceites simultâneos de ofertas diferentes: só uma é aceita e a demanda fecha', async () => {
    const buyer = await newBuyer()
    const demand = await newDemand(buyer)
    const offers = [await newOffer(demand.id), await newOffer(demand.id), await newOffer(demand.id)]
    const accept = (id: string | undefined) =>
      request(app).patch(`/interests/${id}`).set(as(buyer)).send({ status: 'ACCEPTED' })

    const results = await Promise.all([accept(offers[0]), accept(offers[1])])

    expect(results.map((r) => r.status).sort()).toEqual([200, 409])
    const saved = await prisma.demandInterest.findMany({ where: { demandId: demand.id }, select: { status: true } })
    expect(saved.map((i) => i.status).sort()).toEqual(['ACCEPTED', 'REJECTED', 'REJECTED'])
    expect((await prisma.demand.findUniqueOrThrow({ where: { id: demand.id } })).status).toBe('CLOSED')
  })

  it.each(['Sao Paulo', 'são paulo', 'São Paulo'])('demanda é achada pela cidade escrita como "%s"', async (city) => {
    const buyer = await newBuyer()
    const productName = `Quiabo ${randomUUID()}`
    const demand = await newDemand(buyer, { productName, deliveryCity: 'sao paulo' })
    expect(demand.deliveryCity).toBe('São Paulo')

    const res = await request(app)
      .get('/demands')
      .query({ q: productName, state: 'SP', city })
      .set(as(await newProducer()))

    expect(res.body.items.map((d: { id: string }) => d.id)).toEqual([demand.id])
  })

  it('demanda antiga, gravada sem acento, também é achada; a de outra cidade não', async () => {
    const buyer = await newBuyer()
    const productName = `Jiló ${randomUUID()}`
    const old = await newDemand(buyer, { productName })
    await newDemand(buyer, { productName, deliveryCity: 'Santos' })
    // Como ficavam as linhas antes da lista do IBGE.
    await prisma.demand.update({ where: { id: old.id }, data: { deliveryCity: 'Sao Paulo' } })

    const res = await request(app)
      .get('/demands')
      .query({ q: productName, state: 'SP', city: 'São Paulo' })
      .set(as(await newProducer()))

    expect(res.body.items.map((d: { id: string }) => d.id)).toEqual([old.id])
  })
})

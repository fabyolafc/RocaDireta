import request from 'supertest'
import { afterAll, describe, expect, it } from 'vitest'

import { buildPrismaApp } from './prismaApp.js'

const { app, prisma, as, newBuyer, newProducer, newProduct } = buildPrismaApp()
afterAll(() => prisma.$disconnect())

async function newOrder(buyer: string, productId: string, quantity: string): Promise<string> {
  const res = await request(app).post('/orders').set(as(buyer)).send({ productId, quantity, deliveryMethod: 'PICKUP' })
  expect(res.status, JSON.stringify(res.body)).toBe(201)
  return res.body.order.id as string
}
const setStatus = (token: string, orderId: string, status: string) =>
  request(app).patch(`/orders/${orderId}/status`).set(as(token)).send({ status })
const stockOf = async (productId: string) =>
  (await prisma.product.findUniqueOrThrow({ where: { id: productId } })).quantity.toString()

describe('pedidos no PostgreSQL', () => {
  it('total é calculado com decimal e gravado sem perda', async () => {
    const [buyer, producer] = [await newBuyer(), await newProducer()]
    const orderId = await newOrder(buyer, await newProduct(producer, '10'), '1.234')

    const order = await prisma.order.findUniqueOrThrow({ where: { id: orderId } })
    expect(order.quantity.toString()).toBe('1.234')
    expect(order.totalPrice.toFixed(2)).toBe('8.02') // 1,234 × 6,50 = 8,021
  })

  it('dois aceites simultâneos acima do estoque: um 200, um 409, e o estoque nunca fica negativo', async () => {
    const producer = await newProducer()
    const productId = await newProduct(producer, '10')
    const first = await newOrder(await newBuyer(), productId, '7')
    const second = await newOrder(await newBuyer(), productId, '7')

    const results = await Promise.all([setStatus(producer, first, 'ACCEPTED'), setStatus(producer, second, 'ACCEPTED')])

    expect(results.map((r) => r.status).sort()).toEqual([200, 409])
    expect(await stockOf(productId)).toBe('3')
    // O pedido recusado por falta de estoque continua pendente (a transação voltou inteira).
    const statuses = await prisma.order.findMany({ where: { productId }, select: { status: true, stockReserved: true } })
    expect(statuses).toContainEqual({ status: 'ACCEPTED', stockReserved: true })
    expect(statuses).toContainEqual({ status: 'PENDING', stockReserved: false })
  })

  it('o mesmo pedido aceito duas vezes ao mesmo tempo baixa o estoque uma vez só', async () => {
    const producer = await newProducer()
    const productId = await newProduct(producer, '10')
    const orderId = await newOrder(await newBuyer(), productId, '4')

    const results = await Promise.all([setStatus(producer, orderId, 'ACCEPTED'), setStatus(producer, orderId, 'ACCEPTED')])

    expect(results.map((r) => r.status).sort()).toEqual([200, 409])
    expect(await stockOf(productId)).toBe('6')
    expect(await prisma.orderEvent.count({ where: { orderId, status: 'ACCEPTED' } })).toBe(1)
  })

  it('cancelar um pedido aceito devolve o estoque', async () => {
    const producer = await newProducer()
    const productId = await newProduct(producer, '10')
    const orderId = await newOrder(await newBuyer(), productId, '4')
    expect((await setStatus(producer, orderId, 'ACCEPTED')).status).toBe(200)
    expect(await stockOf(productId)).toBe('6')

    expect((await setStatus(producer, orderId, 'CANCELLED')).status).toBe(200)

    expect(await stockOf(productId)).toBe('10')
  })

  it('"não recebi" e a conclusão pelo produtor ao mesmo tempo: só uma das duas vale', async () => {
    const [buyer, producer] = [await newBuyer(), await newProducer()]
    const orderId = await newOrder(buyer, await newProduct(producer, '10'), '4')
    for (const status of ['ACCEPTED', 'READY']) expect((await setStatus(producer, orderId, status)).status).toBe(200)
    expect((await setStatus(producer, orderId, 'COMPLETED')).status).toBe(409)
    // Passa do prazo de 7 dias.
    await prisma.order.update({ where: { id: orderId }, data: { readyAt: new Date(Date.now() - 8 * 86_400_000) } })

    const results = await Promise.all([
      request(app).post(`/orders/${orderId}/not-received`).set(as(buyer)).send({}),
      setStatus(producer, orderId, 'COMPLETED'),
    ])

    expect(results.map((r) => r.status).sort()).toEqual([200, 409])
    const order = await prisma.order.findUniqueOrThrow({ where: { id: orderId } })
    expect(order.status === 'COMPLETED').toBe(order.notReceivedAt === null)
    expect(await prisma.orderEvent.count({ where: { orderId, notReceived: true } })).toBe(order.notReceivedAt ? 1 : 0)
  })

  it('outro produtor não aceita o pedido (404) e o estoque não muda', async () => {
    const productId = await newProduct(await newProducer(), '10')
    const orderId = await newOrder(await newBuyer(), productId, '4')

    expect((await setStatus(await newProducer(), orderId, 'ACCEPTED')).status).toBe(404)

    expect(await stockOf(productId)).toBe('10')
  })
})

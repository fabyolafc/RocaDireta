import request from 'supertest'
import { afterAll, describe, expect, it } from 'vitest'

import { buildPrismaApp } from './prismaApp.js'

const { app, prisma, as, newBuyer, newProducer, newProduct } = buildPrismaApp()
afterAll(() => prisma.$disconnect())

describe('avaliações no PostgreSQL', () => {
  it('editar e excluir mexem só na avaliação do comprador, naquele pedido', async () => {
    const [buyer, producer] = [await newBuyer(), await newProducer()]
    const productId = await newProduct(producer, '10')

    async function reviewedOrder(rating: number): Promise<string> {
      const created = await request(app)
        .post('/orders')
        .set(as(buyer))
        .send({ productId, quantity: '1', deliveryMethod: 'PICKUP' })
      const id = created.body.order.id as string
      for (const status of ['ACCEPTED', 'READY', 'COMPLETED']) {
        expect((await request(app).patch(`/orders/${id}/status`).set(as(status === 'COMPLETED' ? buyer : producer)).send({ status })).status).toBe(200)
      }
      const res = await request(app).post(`/orders/${id}/reviews`).set(as(buyer)).send({ rating, comment: 'Ok' })
      expect(res.status).toBe(201)
      return id
    }
    const first = await reviewedOrder(2)
    const second = await reviewedOrder(3)

    expect((await request(app).put(`/orders/${first}/reviews`).set(as(buyer)).send({ rating: 5 })).status).toBe(200)
    expect(await prisma.review.findFirst({ where: { orderId: first } })).toMatchObject({
      rating: 5,
      comment: null,
      editedAt: expect.any(Date),
    })
    expect(await prisma.review.findFirst({ where: { orderId: second } })).toMatchObject({
      rating: 3,
      comment: 'Ok',
      editedAt: null,
    })

    expect((await request(app).delete(`/orders/${first}/reviews`).set(as(producer))).status).toBe(403)
    expect((await request(app).delete(`/orders/${first}/reviews`).set(as(buyer))).status).toBe(200)
    expect(await prisma.review.count({ where: { orderId: first } })).toBe(0)
    expect(await prisma.review.count({ where: { orderId: second } })).toBe(1)
  })
})

import request from 'supertest'
import { describe, expect, it } from 'vitest'

import { buildTestApp, CATEGORIES, validBuyer, validProducer } from './helpers.js'

async function setup() {
  const ctx = buildTestApp()
  const register = async (body: object) => (await request(ctx.app).post('/auth/register').send(body)).body.token as string
  const buyer = await register(validBuyer)
  const otherBuyer = await register({ ...validBuyer, email: 'mercado@exemplo.test' })
  const producer = await register(validProducer)
  const producer2 = await register({
    ...validProducer,
    email: 'joao@outrositio.test',
    producerProfile: { farmName: 'Fazenda Outro' },
  })
  const as = (token: string) => ({ Authorization: `Bearer ${token}` })

  const product = (
    await request(ctx.app)
      .post('/products')
      .set(as(producer))
      .send({
        name: 'Alface',
        categoryId: CATEGORIES.vegetables.id,
        quantity: '50',
        unit: 'BUNCH',
        price: '2.50',
        pickupAvailable: true,
      })
  ).body.product
  const order = (
    await request(ctx.app)
      .post('/orders')
      .set(as(buyer))
      .send({ productId: product.id, quantity: '10', deliveryMethod: 'PICKUP' })
  ).body.order as { id: string }

  const send = (token: string, content: unknown, orderId = order.id) =>
    request(ctx.app).post(`/orders/${orderId}/messages`).set(as(token)).send({ content })
  const read = (token: string, orderId = order.id) => request(ctx.app).get(`/orders/${orderId}/messages`).set(as(token))
  const unread = async (token: string) => (await request(ctx.app).get('/orders/unread').set(as(token))).body.total as number

  return { ...ctx, buyer, otherBuyer, producer, producer2, as, order, send, read, unread }
}

describe('chat do pedido', () => {
  it('as duas partes conversam; cada uma vê de quem é cada mensagem, sem ids de usuário', async () => {
    const { buyer, producer, send, read } = await setup()

    expect((await send(buyer, 'Bom dia! Consigo retirar sábado?')).status).toBe(201)
    expect((await send(producer, 'Pode sim, das 8h às 12h.')).status).toBe(201)

    const res = await read(buyer)
    expect(res.status).toBe(200)
    expect(res.body.canSend).toBe(true)
    expect(res.body.items).toEqual([
      expect.objectContaining({ content: 'Bom dia! Consigo retirar sábado?', fromMe: true, senderRole: 'BUYER' }),
      expect.objectContaining({ content: 'Pode sim, das 8h às 12h.', fromMe: false, senderRole: 'PRODUCER' }),
    ])
    expect(JSON.stringify(res.body)).not.toMatch(/senderId|buyerId|producerId/)
  })

  it('quem não é parte do pedido não lê nem envia (404)', async () => {
    const { buyer, otherBuyer, producer2, send, read, messages } = await setup()
    await send(buyer, 'Mensagem privada')

    expect((await read(otherBuyer)).status).toBe(404)
    expect((await read(producer2)).status).toBe(404)
    expect((await send(producer2, 'Oi, posso vender mais barato')).status).toBe(404)
    expect(messages.all()).toHaveLength(1)
  })

  it('pedido inexistente responde 404 e id inválido 400', async () => {
    const { buyer, read } = await setup()

    expect((await read(buyer, '00000000-0000-4000-8000-000000000000')).status).toBe(404)
    expect((await read(buyer, 'nao-e-uuid')).status).toBe(400)
  })

  it('indicador de leitura: só abrir a conversa marca como lidas as mensagens recebidas', async () => {
    const { buyer, producer, send, read, unread } = await setup()
    await send(buyer, 'Primeira')
    await send(buyer, 'Segunda')

    expect(await unread(producer)).toBe(2)
    expect(await unread(buyer)).toBe(0) // as próprias mensagens não contam
    expect((await read(buyer)).body.items.every((m: { readAt: string | null }) => m.readAt === null)).toBe(true)

    await read(producer)

    expect(await unread(producer)).toBe(0)
    const seenByBuyer = (await read(buyer)).body.items
    expect(seenByBuyer.every((m: { readAt: string | null }) => m.readAt !== null)).toBe(true)
  })

  it('lista de pedidos mostra quantas mensagens não lidas cada pedido tem', async () => {
    const { app, as, buyer, producer, send } = await setup()
    await send(buyer, 'Oi')

    const list = await request(app).get('/orders').set(as(producer))
    expect(list.body.items[0].unreadMessages).toBe(1)
    const own = await request(app).get('/orders').set(as(buyer))
    expect(own.body.items[0].unreadMessages).toBe(0)
  })

  it('pedido cancelado ou recusado: conversa só para leitura (409 ao enviar)', async () => {
    const { app, as, buyer, producer, order, send, read } = await setup()
    await send(buyer, 'Vou cancelar, desculpe.')
    await request(app).patch(`/orders/${order.id}/status`).set(as(buyer)).send({ status: 'CANCELLED' })

    expect((await send(producer, 'Tudo bem!')).status).toBe(409)
    const res = await read(producer)
    expect(res.body.canSend).toBe(false)
    expect(res.body.items).toHaveLength(1)
  })

  it.each([
    ['vazia', ''],
    ['só espaços', '   \n  '],
    ['longa demais', 'a'.repeat(2001)],
    ['não texto', 123],
  ])('recusa mensagem %s (400)', async (_label, content) => {
    const { buyer, send } = await setup()

    expect((await send(buyer, content)).status).toBe(400)
  })

  it('guarda HTML como texto puro e remove caracteres de controle', async () => {
    const { buyer, send } = await setup()

    const res = await send(buyer, '<script>alert(1)</script>\u0007 ok')

    expect(res.status).toBe(201)
    expect(res.body.message.content).toBe('<script>alert(1)</script> ok')
  })

  it('recusa campos extras como senderId (não dá para forjar o autor)', async () => {
    const { app, as, buyer, order } = await setup()

    const res = await request(app)
      .post(`/orders/${order.id}/messages`)
      .set(as(buyer))
      .send({ content: 'oi', senderId: '00000000-0000-4000-8000-000000000000' })

    expect(res.status).toBe(400)
  })

  it('limita o envio a 30 mensagens por minuto por usuário (429)', async () => {
    const { buyer, send } = await setup()
    for (let i = 0; i < 30; i++) expect((await send(buyer, `msg ${i}`)).status).toBe(201)

    const blocked = await send(buyer, 'mais uma')
    expect(blocked.status).toBe(429)
    expect(blocked.body.error.code).toBe('RATE_LIMITED')
  })
})

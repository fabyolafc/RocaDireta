import request from 'supertest'
import { describe, expect, it } from 'vitest'

import { buildTestApp, CATEGORIES, validBuyer, validProducer } from './helpers.js'

async function setup() {
  const ctx = buildTestApp()
  const register = async (body: object) => (await request(ctx.app).post('/auth/register').send(body)).body.token as string
  const buyer = await register(validBuyer)
  const otherBuyer = await register({ ...validBuyer, email: 'mercado@exemplo.test', name: 'Mercado Central' })
  const producer = await register(validProducer)
  const otherProducer = await register({
    ...validProducer,
    email: 'joao@outrositio.test',
    producerProfile: { farmName: 'Fazenda Outro' },
  })
  const as = (token: string) => ({ Authorization: `Bearer ${token}` })
  const product = (
    await request(ctx.app)
      .post('/products')
      .set(as(producer))
      .send({ name: 'Mel silvestre', categoryId: CATEGORIES.vegetables.id, quantity: '10', unit: 'UNIT', price: '30.00', pickupAvailable: true })
  ).body.product as { id: string }

  const open = (token: string, productId = product.id) =>
    request(ctx.app).post('/conversations').set(as(token)).send({ productId })
  const send = (token: string, id: string, content: unknown) =>
    request(ctx.app).post(`/conversations/${id}/messages`).set(as(token)).send({ content })
  const read = (token: string, id: string) => request(ctx.app).get(`/conversations/${id}/messages`).set(as(token))
  const list = async (token: string) => (await request(ctx.app).get('/conversations').set(as(token))).body.items
  const unread = async (token: string) =>
    (await request(ctx.app).get('/conversations/unread').set(as(token))).body.total as number

  return { ...ctx, buyer, otherBuyer, producer, otherProducer, as, product, open, send, read, list, unread }
}

describe('conversa sobre produto antes do pedido', () => {
  it('lista de conversas vem em páginas, sem repetir, e só com as da própria conta', async () => {
    const { app, as, buyer, otherBuyer, producer, product, open, send } = await setup()
    const ids: string[] = []
    for (const token of [buyer, otherBuyer]) {
      const id = (await open(token)).body.conversation.id as string
      await send(token, id, 'Ainda tem?')
      ids.push(id)
    }
    const page = async (token: string, query: string) =>
      (await request(app).get(`/conversations?${query}`).set(as(token)))

    const first = await page(producer, 'page=1&pageSize=1')
    const second = await page(producer, 'page=2&pageSize=1')
    expect(first.body).toMatchObject({ page: 1, pageSize: 1, total: 2, totalPages: 2 })
    // A mais recente primeiro.
    expect([first, second].map((r) => r.body.items.map((c: { id: string }) => c.id))).toEqual([[ids[1]], [ids[0]]])
    expect(first.body.items[0]).toMatchObject({ product: { id: product.id }, unreadMessages: 1 })

    expect((await page(buyer, 'page=1')).body).toMatchObject({ total: 1, items: [{ id: ids[0] }] })
    expect((await page(producer, 'page=0')).status).toBe(400)
    expect((await page(producer, 'pageSize=51')).status).toBe(400)
  })

  it('comprador tira dúvida e o produtor responde, sem pedido criado', async () => {
    const { buyer, producer, open, send, read, list, orders } = await setup()

    const opened = await open(buyer)
    expect(opened.status).toBe(201)
    const id = opened.body.conversation.id as string
    expect(opened.body.conversation.other).toEqual({ firstName: 'Maria', farmName: 'Sítio Boa Vista', city: null, state: null })

    expect((await send(buyer, id, 'O mel é de qual florada?')).status).toBe(201)
    const [summary] = await list(producer)
    expect(summary).toMatchObject({
      id,
      myRole: 'PRODUCER',
      product: { name: 'Mel silvestre' },
      other: { firstName: 'Restaurante', farmName: null, city: 'Campinas', state: 'SP' },
      lastMessage: { preview: 'O mel é de qual florada?', fromMe: false },
      unreadMessages: 1,
    })

    expect((await send(producer, id, 'Florada de eucalipto.')).status).toBe(201)
    const conversation = await read(buyer, id)
    expect(conversation.body.items.map((m: { content: string; fromMe: boolean }) => [m.content, m.fromMe])).toEqual([
      ['O mel é de qual florada?', true],
      ['Florada de eucalipto.', false],
    ])
    expect(orders.all()).toHaveLength(0)
  })

  it('abrir de novo retoma a mesma conversa (uma por comprador e produto)', async () => {
    const { buyer, open, conversations } = await setup()

    const first = (await open(buyer)).body.conversation.id
    const second = (await open(buyer)).body.conversation.id

    expect(second).toBe(first)
    expect(conversations.all()).toHaveLength(1)
  })

  it('não expõe nome completo, e-mail nem ids de usuário', async () => {
    const { buyer, producer, open, send, read, list } = await setup()
    const id = (await open(buyer)).body.conversation.id
    await send(buyer, id, 'Oi')

    const payloads = JSON.stringify([await list(producer), (await read(producer, id)).body, await list(buyer)])

    expect(payloads).not.toContain('Maria Produtora')
    expect(payloads).not.toContain('Sabor da Terra')
    expect(payloads).not.toContain(validBuyer.email)
    expect(payloads).not.toMatch(/buyerId|producerId|senderId/)
  })

  it('quem não é parte não lê nem envia (404)', async () => {
    const { buyer, otherBuyer, otherProducer, open, send, read, messages } = await setup()
    const id = (await open(buyer)).body.conversation.id
    await send(buyer, id, 'Mensagem privada')

    expect((await read(otherBuyer, id)).status).toBe(404)
    expect((await read(otherProducer, id)).status).toBe(404)
    expect((await send(otherProducer, id, 'Vendo mais barato')).status).toBe(404)
    expect(messages.all()).toHaveLength(1)
  })

  it('só comprador abre conversa (403 para produtor); produto inativo ou inexistente é 404', async () => {
    const { app, as, producer, otherProducer, buyer, open, product } = await setup()

    expect((await open(otherProducer)).status).toBe(403)
    expect((await open(buyer, '00000000-0000-4000-8000-000000000000')).status).toBe(404)
    await request(app).delete(`/products/${product.id}`).set(as(producer))
    expect((await open(buyer)).status).toBe(404)
  })

  it('não lidas: aparecem para quem recebeu e somem ao abrir', async () => {
    const { buyer, producer, open, send, read, unread } = await setup()
    const id = (await open(buyer)).body.conversation.id
    await send(buyer, id, 'Primeira')
    await send(buyer, id, 'Segunda')

    expect(await unread(producer)).toBe(2)
    expect(await unread(buyer)).toBe(0)
    await read(producer, id)
    expect(await unread(producer)).toBe(0)
  })

  it('conversa aberta sem mensagens não aparece na lista', async () => {
    const { buyer, producer, open, list } = await setup()
    await open(buyer)

    expect(await list(buyer)).toEqual([])
    expect(await list(producer)).toEqual([])
  })

  it('valida a mensagem como no chat do pedido (vazia ou longa: 400)', async () => {
    const { buyer, open, send } = await setup()
    const id = (await open(buyer)).body.conversation.id

    expect((await send(buyer, id, '   ')).status).toBe(400)
    expect((await send(buyer, id, 'a'.repeat(2001))).status).toBe(400)
  })

  it('o limite de 30 mensagens por minuto vale somando pedido e conversas', async () => {
    const { app, as, buyer, open, send, product } = await setup()
    const id = (await open(buyer)).body.conversation.id
    const order = (
      await request(app).post('/orders').set(as(buyer)).send({ productId: product.id, quantity: '1', deliveryMethod: 'PICKUP' })
    ).body.order as { id: string }
    for (let i = 0; i < 15; i++) expect((await send(buyer, id, `c${i}`)).status).toBe(201)
    for (let i = 0; i < 15; i++) {
      expect((await request(app).post(`/orders/${order.id}/messages`).set(as(buyer)).send({ content: `p${i}` })).status).toBe(201)
    }

    expect((await send(buyer, id, 'mais uma')).status).toBe(429)
  })
})

describe('editar e excluir mensagem da conversa', () => {
  it('só o autor muda; a prévia da lista e o contador acompanham', async () => {
    const { app, as, buyer, otherBuyer, producer, open, send, read, list, unread } = await setup()
    const id = (await open(buyer)).body.conversation.id as string
    const messageId = (await send(buyer, id, 'Tem mel escuro?')).body.message.id as string
    const url = `/conversations/${id}/messages/${messageId}`
    const edit = (token: string, content: string) => request(app).patch(url).set(as(token)).send({ content })
    const remove = (token: string) => request(app).delete(url).set(as(token))

    for (const token of [producer, otherBuyer]) {
      expect((await edit(token, 'Forjada')).status).toBe(404)
      expect((await remove(token)).status).toBe(404)
    }

    expect((await edit(buyer, 'Tem mel claro?')).status).toBe(200)
    expect((await list(producer))[0]).toMatchObject({ lastMessage: { preview: 'Tem mel claro?' }, unreadMessages: 1 })

    expect((await remove(buyer)).body.message).toMatchObject({ deleted: true, content: 'Mensagem apagada' })
    expect((await list(producer))[0]).toMatchObject({ lastMessage: { preview: 'Mensagem apagada' }, unreadMessages: 0 })
    expect(await unread(producer)).toBe(0)
    expect((await read(producer, id)).body.items).toHaveLength(1)
    expect((await edit(buyer, 'Voltei')).status).toBe(404)
  })
})

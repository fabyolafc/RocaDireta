import request from 'supertest'
import { afterAll, describe, expect, it } from 'vitest'

import { buildPrismaApp } from './prismaApp.js'

const { app, prisma, as, newBuyer, newProducer, newProduct } = buildPrismaApp()
afterAll(() => prisma.$disconnect())

describe('mensagens no PostgreSQL', () => {
  it('editar e excluir mexem só na mensagem do autor, e o texto apagado não fica no banco', async () => {
    const [buyer, producer] = [await newBuyer(), await newProducer()]
    const productId = await newProduct(producer, '10')
    const opened = await request(app).post('/conversations').set(as(buyer)).send({ productId })
    const thread = `/conversations/${opened.body.conversation.id as string}/messages`
    const send = async (content: string) =>
      (await request(app).post(thread).set(as(buyer)).send({ content })).body.message.id as string
    const first = await send('Primeira')
    const second = await send('Segunda')
    const unread = async () => (await request(app).get('/conversations/unread').set(as(producer))).body.total as number

    expect((await request(app).patch(`${thread}/${first}`).set(as(producer)).send({ content: 'X' })).status).toBe(404)
    expect((await request(app).patch(`${thread}/${first}`).set(as(buyer)).send({ content: 'Editada' })).status).toBe(200)
    expect(await prisma.message.findUniqueOrThrow({ where: { id: first } })).toMatchObject({ content: 'Editada', deletedAt: null })
    expect(await unread()).toBe(2)

    expect((await request(app).delete(`${thread}/${first}`).set(as(buyer))).status).toBe(200)
    expect((await prisma.message.findUniqueOrThrow({ where: { id: first } })).content).toBe('Mensagem apagada')
    expect((await prisma.message.findUniqueOrThrow({ where: { id: second } })).content).toBe('Segunda')
    expect(await unread()).toBe(1)
    expect((await request(app).patch(`${thread}/${first}`).set(as(buyer)).send({ content: 'Volta' })).status).toBe(404)
  })
})

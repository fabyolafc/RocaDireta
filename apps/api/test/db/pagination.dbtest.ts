import request from 'supertest'
import { afterAll, describe, expect, it } from 'vitest'

import { buildPrismaApp } from './prismaApp.js'

const { app, prisma, as, newBuyer, newProducer, newProduct } = buildPrismaApp()
afterAll(() => prisma.$disconnect())

/** Percorre todas as páginas e devolve os IDs na ordem recebida. */
async function collect(path: string, token: string, pageSize: number): Promise<string[]> {
  const ids: string[] = []
  let page = 1
  let totalPages = 1
  do {
    const res = await request(app).get(`${path}?page=${page}&pageSize=${pageSize}`).set(as(token))
    expect(res.status, JSON.stringify(res.body)).toBe(200)
    ids.push(...res.body.items.map((i: { id: string }) => i.id))
    totalPages = res.body.totalPages
    page += 1
  } while (page <= totalPages)
  return ids
}

describe('paginação no PostgreSQL', () => {
  it('meus produtos com a mesma data de alteração: cada um aparece uma única vez', async () => {
    const producer = await newProducer()
    const ids: string[] = []
    for (let i = 0; i < 7; i++) ids.push(await newProduct(producer, '10'))
    await prisma.product.updateMany({ where: { id: { in: ids } }, data: { updatedAt: new Date('2026-01-01') } })

    // Empate desfeito pelo id, então a ordem é sempre a mesma.
    expect(await collect('/products/mine', producer, 2)).toEqual([...ids].sort())
  })

  it('conversas: percorre todas, ignora as vazias e as de outras contas', async () => {
    const producer = await newProducer()
    const buyer = await newBuyer()
    const ids: string[] = []
    for (let i = 0; i < 5; i++) {
      const productId = await newProduct(producer, '10')
      const opened = await request(app).post('/conversations').set(as(buyer)).send({ productId })
      const id = opened.body.conversation.id as string
      // A última conversa fica sem mensagem.
      if (i === 4) break
      const sent = await request(app).post(`/conversations/${id}/messages`).set(as(buyer)).send({ content: 'Tem hoje?' })
      expect(sent.status).toBe(201)
      ids.push(id)
    }
    await prisma.conversation.updateMany({ where: { id: { in: ids } }, data: { updatedAt: new Date('2026-01-01') } })

    expect(await collect('/conversations', producer, 3)).toEqual([...ids].sort())
    expect(await collect('/conversations', await newBuyer(), 3)).toEqual([])
  })
})

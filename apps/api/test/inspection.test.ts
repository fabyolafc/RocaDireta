import request from 'supertest'
import { describe, expect, it } from 'vitest'

import { requiresInspection } from '../src/domain/categories.js'
import { INSPECTION_REQUIRED_MESSAGE } from '../src/services/productService.js'
import { buildTestApp, CATEGORIES, validProducer } from './helpers.js'

const meat = {
  name: 'Frango caipira inteiro',
  categoryId: CATEGORIES.meat.id,
  quantity: '20',
  unit: 'KG',
  price: '28,90',
  pickupAvailable: true,
}

async function setup() {
  const ctx = buildTestApp()
  const token = (await request(ctx.app).post('/auth/register').send(validProducer)).body.token as string
  const auth = { Authorization: `Bearer ${token}` }
  const create = (body: object) => request(ctx.app).post('/products').set(auth).send(body)
  const update = (id: string, body: object) => request(ctx.app).patch(`/products/${id}`).set(auth).send(body)
  return { ...ctx, create, update }
}

describe('requiresInspection', () => {
  it('vale para carnes, peixes, laticínios, ovos e mel; não para vegetais nem "Outros"', () => {
    for (const slug of ['carnes-e-aves', 'peixes', 'laticinios', 'ovos', 'mel-e-derivados']) {
      expect(requiresInspection({ slug })).toBe(true)
    }
    for (const slug of ['hortalicas', 'frutas', 'outros']) expect(requiresInspection({ slug })).toBe(false)
    expect(requiresInspection(null)).toBe(false)
  })
})

describe('GET /categories', () => {
  it('lista "Carnes e aves" e "Peixes" e diz quais categorias exigem inspeção', async () => {
    const { app } = buildTestApp()
    const res = await request(app).get('/categories')
    const bySlug = Object.fromEntries(
      res.body.items.map((c: { slug: string; requiresInspection: boolean }) => [c.slug, c.requiresInspection]),
    )
    expect(bySlug['carnes-e-aves']).toBe(true)
    expect(bySlug.peixes).toBe(true)
    expect(bySlug.ovos).toBe(true)
    expect(bySlug.hortalicas).toBe(false)
  })
})

describe('declaração de inspeção ao publicar', () => {
  it('recusa produto de origem animal sem a declaração (400 no campo)', async () => {
    const { create, products } = await setup()

    const res = await create(meat)

    expect(res.status).toBe(400)
    expect(res.body.error.details).toEqual([{ path: 'inspectionDeclared', message: INSPECTION_REQUIRED_MESSAGE }])
    expect(products.all()).toHaveLength(0)
  })

  it('vale também para peixes e para ovos, categoria que já existia', async () => {
    const { create } = await setup()
    expect((await create({ ...meat, name: 'Tilápia fresca', categoryId: CATEGORIES.fish.id })).status).toBe(400)
    const res = await create({ ...meat, name: 'Ovos caipiras', categoryId: CATEGORIES.eggs.id, unit: 'DOZEN' })
    expect(res.status).toBe(400)
  })

  it('aceita com a declaração e o número do registro', async () => {
    const { create } = await setup()

    const res = await create({ ...meat, inspectionDeclared: true, inspectionRegistry: '  SIE-MG 123/2024 ' })

    expect(res.status).toBe(201)
    expect(res.body.product).toMatchObject({ inspectionDeclared: true, inspectionRegistry: 'SIE-MG 123/2024' })
  })

  it('número do registro é opcional; vazio vira null', async () => {
    const { create } = await setup()
    const res = await create({ ...meat, inspectionDeclared: true, inspectionRegistry: '' })
    expect(res.status).toBe(201)
    expect(res.body.product.inspectionRegistry).toBeNull()
  })

  it('recusa registro longo, com caracteres estranhos ou só pontuação', async () => {
    const { create } = await setup()
    for (const inspectionRegistry of ['x'.repeat(41), '<script>', 'SIF;DROP', '-', ' ./- ']) {
      expect((await create({ ...meat, inspectionDeclared: true, inspectionRegistry })).status).toBe(400)
    }
  })

  it('fora das categorias de origem animal a declaração é ignorada (não vira selo)', async () => {
    const { create } = await setup()
    const res = await create({
      ...meat,
      name: 'Alface',
      categoryId: CATEGORIES.vegetables.id,
      unit: 'BUNCH',
      inspectionDeclared: true,
      inspectionRegistry: 'SIF 1',
    })
    expect(res.status).toBe(201)
    expect(res.body.product).toMatchObject({ inspectionDeclared: false, inspectionRegistry: null })
  })
})

describe('declaração de inspeção ao editar', () => {
  it('trocar para categoria de origem animal exige a declaração', async () => {
    const { create, update } = await setup()
    const { id } = (await create({ ...meat, categoryId: CATEGORIES.vegetables.id })).body.product

    expect((await update(id, { categoryId: CATEGORIES.meat.id })).status).toBe(400)
    const ok = await update(id, { categoryId: CATEGORIES.meat.id, inspectionDeclared: true })
    expect(ok.status).toBe(200)
    expect(ok.body.product.inspectionDeclared).toBe(true)
  })

  it('não dá para retirar a declaração de um produto ativo', async () => {
    const { create, update } = await setup()
    const { id } = (await create({ ...meat, inspectionDeclared: true })).body.product

    const res = await update(id, { inspectionDeclared: false })

    expect(res.status).toBe(400)
    expect(res.body.error.details[0].path).toBe('inspectionDeclared')
  })

  it('produto antigo sem declaração pode ser pausado, mas só volta ao catálogo com ela', async () => {
    const { create, update, products } = await setup()
    // Simula um anúncio de ovos publicado antes da regra existir.
    const { id } = (await create({ ...meat, categoryId: CATEGORIES.vegetables.id })).body.product
    await products.update(id, { categoryId: CATEGORIES.eggs.id })

    expect((await update(id, { price: '15' })).status).toBe(400)
    expect((await update(id, { status: 'INACTIVE' })).status).toBe(200)
    expect((await update(id, { price: '15' })).status).toBe(200)
    expect((await update(id, { status: 'ACTIVE' })).status).toBe(400)
    expect((await update(id, { status: 'ACTIVE', inspectionDeclared: true })).status).toBe(200)
  })

  it('retirar a declaração apaga o número do registro', async () => {
    const { create, update } = await setup()
    const { id } = (await create({ ...meat, inspectionDeclared: true, inspectionRegistry: 'SIF 99' })).body.product

    const res = await update(id, { status: 'INACTIVE', inspectionDeclared: false })

    expect(res.status).toBe(200)
    expect(res.body.product).toMatchObject({ inspectionDeclared: false, inspectionRegistry: null })
  })
})

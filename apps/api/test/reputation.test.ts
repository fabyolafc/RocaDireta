import request from 'supertest'
import { describe, expect, it } from 'vitest'

import { REVIEW_ALREADY_EXISTS } from '../src/repositories/reviewRepository.js'
import { REVIEW_ONLY_COMPLETED } from '../src/services/reviewService.js'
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

async function setup() {
  const ctx = buildTestApp()
  const register = async (body: object) => {
    const res = await request(ctx.app).post('/auth/register').send(body)
    return { token: res.body.token as string, id: res.body.user.id as string }
  }
  const buyer = await register({ ...validBuyer, phone: '(19) 99999-0000' })
  const otherBuyer = await register({ ...validBuyer, name: 'Mercado Central', email: 'mercado@exemplo.test' })
  const producer = await register({ ...validProducer, phone: '(11) 98888-0000' })
  const as = (token: string) => ({ Authorization: `Bearer ${token}` })

  const product = (await request(ctx.app).post('/products').set(as(producer.token)).send(validProduct)).body.product as {
    id: string
  }

  /** Cria um pedido e o leva até `until` pelo caminho permitido. */
  async function orderUntil(until: 'PENDING' | 'ACCEPTED' | 'COMPLETED', who = buyer) {
    const created = await request(ctx.app)
      .post('/orders')
      .set(as(who.token))
      .send({ productId: product.id, quantity: '1', deliveryMethod: 'PICKUP' })
    const id = created.body.order.id as string
    const move = (token: string, status: string) =>
      request(ctx.app).patch(`/orders/${id}/status`).set(as(token)).send({ status })
    if (until !== 'PENDING') await move(producer.token, 'ACCEPTED')
    if (until === 'COMPLETED') {
      await move(producer.token, 'READY')
      await move(who.token, 'COMPLETED')
    }
    return id
  }

  const review = (orderId: string, token: string, body: object) =>
    request(ctx.app).post(`/orders/${orderId}/reviews`).set(as(token)).send(body)
  const reviewsOf = (orderId: string, token: string) =>
    request(ctx.app).get(`/orders/${orderId}/reviews`).set(as(token))

  return { ...ctx, buyer, otherBuyer, producer, as, product, orderUntil, review, reviewsOf }
}

describe('avaliações de pedido', () => {
  it('cada parte avalia a outra depois da conclusão', async () => {
    const { orderUntil, review, reviewsOf, buyer, producer, reviews } = await setup()
    const id = await orderUntil('COMPLETED')

    expect((await reviewsOf(id, buyer.token)).body.reviews).toEqual({ mine: null, theirs: null, canReview: true })

    const res = await review(id, buyer.token, { rating: 5, comment: '  Tomates ótimos!  ' })
    expect(res.status).toBe(201)
    expect(res.body.reviews.canReview).toBe(false)
    expect(res.body.reviews.mine).toMatchObject({ rating: 5, comment: 'Tomates ótimos!', reviewerFirstName: 'Restaurante' })
    // O avaliado vem do pedido: o produtor.
    expect(reviews.all()[0]).toMatchObject({ reviewerId: buyer.id, reviewedUserId: producer.id })
    // A resposta não expõe ids de usuário.
    expect(JSON.stringify(res.body)).not.toContain(producer.id)

    expect((await review(id, producer.token, { rating: 4 })).status).toBe(201)
    const forProducer = (await reviewsOf(id, producer.token)).body.reviews
    expect(forProducer.mine).toMatchObject({ rating: 4, comment: null })
    expect(forProducer.theirs).toMatchObject({ rating: 5 })
  })

  it('recusa avaliar pedido que não foi concluído (409)', async () => {
    const { orderUntil, review, reviewsOf, buyer } = await setup()
    const id = await orderUntil('ACCEPTED')

    expect((await reviewsOf(id, buyer.token)).body.reviews.canReview).toBe(false)
    const res = await review(id, buyer.token, { rating: 5 })
    expect(res.status).toBe(409)
    expect(res.body.error.message).toBe(REVIEW_ONLY_COMPLETED)
  })

  it('recusa a segunda avaliação do mesmo autor no mesmo pedido (409)', async () => {
    const { orderUntil, review, buyer, reviews } = await setup()
    const id = await orderUntil('COMPLETED')

    await review(id, buyer.token, { rating: 5 })
    const again = await review(id, buyer.token, { rating: 1 })

    expect(again.status).toBe(409)
    expect(again.body.error.message).toBe(REVIEW_ALREADY_EXISTS)
    expect(reviews.all()).toHaveLength(1)
  })

  it('quem não participa do pedido recebe 404 ao ver ou avaliar', async () => {
    const { orderUntil, review, reviewsOf, otherBuyer, reviews } = await setup()
    const id = await orderUntil('COMPLETED')

    expect((await reviewsOf(id, otherBuyer.token)).status).toBe(404)
    expect((await review(id, otherBuyer.token, { rating: 1 })).status).toBe(404)
    expect(reviews.all()).toHaveLength(0)
  })

  it('valida nota inteira de 1 a 5, comentário curto e recusa campos extras', async () => {
    const { orderUntil, review, buyer, producer, reviews } = await setup()
    const id = await orderUntil('COMPLETED')

    for (const body of [{ rating: 0 }, { rating: 6 }, { rating: 4.5 }, { rating: '5' }, {}, { rating: 5, comment: 'a'.repeat(1001) }]) {
      expect((await review(id, buyer.token, body)).status).toBe(400)
    }
    // reviewedUserId vindo do cliente é ignorado: o avaliado sai do pedido.
    await review(id, buyer.token, { rating: 3, reviewedUserId: buyer.id })
    expect(reviews.all()[0]?.reviewedUserId).toBe(producer.id)
  })

  it('exige login', async () => {
    const { app, orderUntil } = await setup()
    const id = await orderUntil('COMPLETED')
    expect((await request(app).post(`/orders/${id}/reviews`).send({ rating: 5 })).status).toBe(401)
  })
})

describe('GET /producers/:id (perfil público)', () => {
  it('mostra dados públicos e a nota média, sem e-mail nem telefone', async () => {
    const { app, orderUntil, review, buyer, otherBuyer, producer } = await setup()
    await review(await orderUntil('COMPLETED', buyer), buyer.token, { rating: 5 })
    await review(await orderUntil('COMPLETED', otherBuyer), otherBuyer.token, { rating: 4 })

    const res = await request(app).get(`/producers/${producer.id}`)

    expect(res.status).toBe(200)
    expect(res.body.producer).toMatchObject({
      id: producer.id,
      firstName: 'Maria',
      farmName: 'Sítio Boa Vista',
      rating: { average: 4.5, count: 2 },
      isFavorite: null,
    })
    const text = JSON.stringify(res.body)
    expect(text).not.toContain(validProducer.email)
    expect(text).not.toContain('98888')
    expect(text).not.toContain('Produtora')
  })

  it('sem avaliações, a média é null', async () => {
    const { app, producer } = await setup()
    const res = await request(app).get(`/producers/${producer.id}`)
    expect(res.body.producer.rating).toEqual({ average: null, count: 0 })
  })

  it('comprador não é produtor: 404; id inválido: 400', async () => {
    const { app, buyer } = await setup()
    expect((await request(app).get(`/producers/${buyer.id}`)).status).toBe(404)
    expect((await request(app).get('/producers/nao-e-uuid')).status).toBe(400)
  })

  it('lista as avaliações recebidas, mais novas primeiro, só com o primeiro nome do autor', async () => {
    const { app, orderUntil, review, buyer, otherBuyer, producer } = await setup()
    await review(await orderUntil('COMPLETED', buyer), buyer.token, { rating: 5, comment: 'Primeira' })
    await review(await orderUntil('COMPLETED', otherBuyer), otherBuyer.token, { rating: 3, comment: 'Segunda' })

    const res = await request(app).get(`/producers/${producer.id}/reviews`)

    expect(res.status).toBe(200)
    expect(res.body.total).toBe(2)
    expect(res.body.items.map((r: { comment: string }) => r.comment)).toEqual(['Segunda', 'Primeira'])
    expect(res.body.items[0].reviewerFirstName).toBe('Mercado')
    expect(JSON.stringify(res.body)).not.toContain(otherBuyer.id)
  })

  it('o catálogo filtra os produtos ativos do produtor', async () => {
    const { app, producer, buyer, product } = await setup()

    const mine = await request(app).get('/products').query({ producerId: producer.id })
    expect(mine.body.items.map((p: { id: string }) => p.id)).toEqual([product.id])

    const none = await request(app).get('/products').query({ producerId: buyer.id })
    expect(none.body.items).toEqual([])
  })
})

describe('favoritos', () => {
  it('comprador salva, vê na lista e no perfil, e remove', async () => {
    const { app, as, buyer, producer } = await setup()

    expect((await request(app).post(`/favorites/${producer.id}`).set(as(buyer.token))).status).toBe(204)
    // Idempotente: salvar de novo não duplica.
    expect((await request(app).post(`/favorites/${producer.id}`).set(as(buyer.token))).status).toBe(204)

    const list = await request(app).get('/favorites').set(as(buyer.token))
    expect(list.body.total).toBe(1)
    expect(list.body.items[0]).toMatchObject({ id: producer.id, farmName: 'Sítio Boa Vista' })

    const profile = await request(app).get(`/producers/${producer.id}`).set(as(buyer.token))
    expect(profile.body.producer.isFavorite).toBe(true)

    expect((await request(app).delete(`/favorites/${producer.id}`).set(as(buyer.token))).status).toBe(204)
    expect((await request(app).get('/favorites').set(as(buyer.token))).body.total).toBe(0)
    expect((await request(app).get(`/producers/${producer.id}`).set(as(buyer.token))).body.producer.isFavorite).toBe(false)
  })

  it('a lista é de cada comprador', async () => {
    const { app, as, buyer, otherBuyer, producer } = await setup()
    await request(app).post(`/favorites/${producer.id}`).set(as(buyer.token))

    expect((await request(app).get('/favorites').set(as(otherBuyer.token))).body.total).toBe(0)
  })

  it('só comprador usa favoritos (produtor: 403; sem login: 401)', async () => {
    const { app, as, producer } = await setup()
    expect((await request(app).get('/favorites').set(as(producer.token))).status).toBe(403)
    expect((await request(app).post(`/favorites/${producer.id}`).set(as(producer.token))).status).toBe(403)
    expect((await request(app).get('/favorites')).status).toBe(401)
  })

  it('não salva quem não é produtor (404)', async () => {
    const { app, as, buyer, otherBuyer } = await setup()
    const res = await request(app).post(`/favorites/${otherBuyer.id}`).set(as(buyer.token))
    expect(res.status).toBe(404)
    expect((await request(app).get('/favorites').set(as(buyer.token))).body.total).toBe(0)
  })
})

import { expect, test } from '@playwright/test'

import { acceptOffer, createBuyer, createDemand, createOffer, createProducer, createProduct, login } from './support'

// Critérios em specs/pedidos.md

test('PED-01 a PED-04: comprador pede pelo catálogo, produtor aceita, prepara e o pedido é concluído', async ({
  page,
  request,
  browser,
}) => {
  const producer = await createProducer(request, 'Sítio Pedido')
  const name = `Beterraba ${Date.now()}`
  await createProduct(request, producer.token, name) // 50 kg a R$ 6,50
  const buyer = await createBuyer(request, 'Restaurante Pedinte')

  // PED-01: pedido pelo catálogo, total calculado pela API.
  await login(page, buyer.email)
  await page.goto('/produtos')
  await page.getByLabel('Buscar produto').fill(name)
  await page.getByRole('button', { name: 'Buscar' }).click()
  await page.getByText(name).click()
  await page.getByLabel(/^Quantidade/).fill('4')
  await page.getByRole('button', { name: 'Enviar pedido' }).click()

  await expect(page).toHaveURL(/\/pedidos\/[0-9a-f-]{36}$/)
  const orderUrl = page.url()
  await expect(page.getByText('Aguardando o produtor').first()).toBeVisible()
  await expect(page.getByText('R$ 26,00')).toBeVisible()
  // PED-03: contato só depois do aceite.
  await expect(page.getByText(producer.email)).toHaveCount(0)

  // PED-02: produtor aceita; estoque baixa; contato liberado.
  const producerPage = await browser.newPage()
  await login(producerPage, producer.email)
  await producerPage.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Pedidos' }).click()
  await producerPage.getByText(name).click()
  await expect(producerPage.getByText('Restaurante Pedinte').first()).toBeVisible()
  await producerPage.getByLabel('Recado junto com a mudança (opcional)').fill('Separo amanhã cedo.')
  await producerPage.getByRole('button', { name: 'Aceitar pedido' }).click()
  await expect(producerPage.getByText('Aceito').first()).toBeVisible()
  await expect(producerPage.getByText(buyer.email)).toBeVisible()
  await expect(producerPage.getByText('“Separo amanhã cedo.”')).toBeVisible()

  await producerPage.goto('/meus-produtos')
  await expect(producerPage.getByRole('listitem').filter({ hasText: name }).getByText(/46 kg/)).toBeVisible()

  // PED-04: produtor marca como pronto; comprador conclui.
  await producerPage.goBack()
  await producerPage.getByRole('button', { name: 'Marcar como pronto' }).click()
  await expect(producerPage.getByText('Pronto').first()).toBeVisible()
  await producerPage.close()

  await page.goto(orderUrl)
  await expect(page.getByText(producer.email)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Aceitar pedido' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Confirmar conclusão' }).click()
  await expect(page.getByText('Concluído').first()).toBeVisible()
  await expect(page.getByRole('heading', { name: 'O que fazer agora' })).toHaveCount(0)
})

test('PED-05: oferta aceita vira pedido com os valores combinados, uma única vez', async ({ page, request }) => {
  const buyer = await createBuyer(request, 'Mercado Combinado')
  const productName = `Abacate ${Date.now()}`
  const demandId = await createDemand(request, buyer.token, productName)
  const producer = await createProducer(request, 'Sítio Combinado')
  const interestId = await createOffer(request, producer.token, demandId, '6.80')
  await acceptOffer(request, buyer.token, interestId)

  await login(page, buyer.email)
  await page.goto(`/demandas/${demandId}`)
  await page.getByRole('button', { name: 'Criar pedido' }).click()

  await expect(page).toHaveURL(/\/pedidos\/[0-9a-f-]{36}$/)
  await expect(page.getByText('Aceito').first()).toBeVisible()
  await expect(page.getByText('R$ 272,00')).toBeVisible() // 40 kg × R$ 6,80

  // De volta à demanda: o botão vira "Ver pedido" (não duplica).
  await page.goto(`/demandas/${demandId}`)
  await expect(page.getByRole('link', { name: 'Ver pedido' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Criar pedido' })).toHaveCount(0)
})

test('PED-06: quem não participa do pedido não o vê', async ({ page, request }) => {
  const producer = await createProducer(request, 'Sítio Privado')
  const productId = await createProduct(request, producer.token, `Pepino ${Date.now()}`)
  const buyer = await createBuyer(request)
  const res = await request.post('http://localhost:3334/orders', {
    data: { productId, quantity: '1', deliveryMethod: 'PICKUP' },
    headers: { Authorization: `Bearer ${buyer.token}` },
  })
  const { order } = (await res.json()) as { order: { id: string } }

  const intruder = await createBuyer(request, 'Curioso')
  await login(page, intruder.email)
  await page.goto(`/pedidos/${order.id}`)
  await expect(page.getByText('Pedido não encontrado.')).toBeVisible()
})

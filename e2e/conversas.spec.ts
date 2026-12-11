import { expect, test } from '@playwright/test'

import { createBuyer, createProducer, createProduct, login } from './support'

// Critérios em specs/perfil-conversas.md

test('CONV-01 e CONV-02: comprador tira dúvida antes do pedido e o produtor responde', async ({
  page,
  request,
  browser,
}) => {
  const producer = await createProducer(request, 'Sítio Dúvida')
  const name = `Mel ${Date.now()}`
  const productId = await createProduct(request, producer.token, name)
  const buyer = await createBuyer(request, 'Padaria Pergunta')

  // CONV-01: pela página do produto, sem criar pedido.
  await login(page, buyer.email)
  await page.goto(`/produtos/${productId}`)
  await page.getByRole('button', { name: 'Tirar dúvida com o produtor' }).click()
  await expect(page).toHaveURL(/\/conversas\/[0-9a-f-]+$/)
  await expect(page.getByRole('heading', { name })).toBeVisible()
  await page.getByLabel('Sua mensagem').fill('O mel é de qual florada?')
  await page.getByLabel('Sua mensagem').press('Enter')
  await expect(page.getByText('O mel é de qual florada?')).toBeVisible()

  // CONV-02: o produtor vê a conversa com aviso de não lida e responde.
  const producerPage = await browser.newPage()
  await login(producerPage, producer.email)
  await expect(producerPage.getByRole('link', { name: /Conversas.*1 mensagens não lidas/ })).toBeVisible({ timeout: 35_000 })
  await producerPage.getByRole('link', { name: /Conversas/ }).click()
  await producerPage.getByRole('link', { name: new RegExp(name) }).click()
  await expect(producerPage.getByText('O mel é de qual florada?')).toBeVisible()
  await producerPage.getByLabel('Sua mensagem').fill('Florada de eucalipto.')
  await producerPage.getByLabel('Sua mensagem').press('Enter')

  await expect(page.getByText('Florada de eucalipto.')).toBeVisible({ timeout: 15_000 })
  await producerPage.close()
})

test('CONV-03: visitante é convidado a entrar para tirar dúvida', async ({ page, request }) => {
  const producer = await createProducer(request, 'Sítio Visitante')
  const productId = await createProduct(request, producer.token, `Queijo ${Date.now()}`)

  await page.goto(`/produtos/${productId}`)
  await expect(page.getByRole('button', { name: 'Tirar dúvida com o produtor' })).toHaveCount(0)
  await expect(page.getByText(/para tirar dúvidas com o produtor antes de pedir/)).toBeVisible()
})

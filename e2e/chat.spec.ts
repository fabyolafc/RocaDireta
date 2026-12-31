import { expect, test, type APIRequestContext } from '@playwright/test'

import { answerConfirm, API, createBuyer, createProducer, createProduct, login } from './support'

// Critérios em specs/chat.md

async function orderBetween(request: APIRequestContext) {
  const producer = await createProducer(request, 'Sítio Conversa')
  const productId = await createProduct(request, producer.token, `Couve ${Date.now()}`)
  const buyer = await createBuyer(request, 'Restaurante Conversa')
  const res = await request.post(`${API}/orders`, {
    data: { productId, quantity: '2', deliveryMethod: 'PICKUP' },
    headers: { Authorization: `Bearer ${buyer.token}` },
  })
  const { order } = (await res.json()) as { order: { id: string } }
  return { producer, buyer, orderId: order.id }
}

test('CHAT-01 a CHAT-03: comprador e produtor conversam no pedido, com aviso de não lida e de leitura', async ({
  page,
  request,
  browser,
}) => {
  const { producer, buyer, orderId } = await orderBetween(request)

  // CHAT-01: comprador envia pela página do pedido (Enter envia).
  await login(page, buyer.email)
  await page.goto(`/pedidos/${orderId}`)
  await expect(page.getByText('Nenhuma mensagem ainda. Diga um oi!')).toBeVisible()
  await page.getByLabel('Sua mensagem').fill('Bom dia! Posso retirar sábado de manhã?')
  await page.getByLabel('Sua mensagem').press('Enter')
  await expect(page.getByText('Bom dia! Posso retirar sábado de manhã?')).toBeVisible()
  await expect(page.getByText(/· Enviada/)).toBeVisible()

  // CHAT-03: o produtor vê o aviso de mensagem nova no menu e na lista.
  const producerPage = await browser.newPage()
  await login(producerPage, producer.email)
  await expect(producerPage.getByRole('link', { name: /Pedidos.*1 mensagens não lidas/ })).toBeVisible({ timeout: 35_000 })
  await producerPage.getByRole('link', { name: /Pedidos/ }).click()
  await expect(producerPage.getByText('1 mensagem nova')).toBeVisible()

  // CHAT-01: produtor abre o pedido, lê e responde.
  await producerPage.getByText('1 mensagem nova').click()
  await expect(producerPage.getByText('Bom dia! Posso retirar sábado de manhã?')).toBeVisible()
  await producerPage.getByLabel('Sua mensagem').fill('Pode sim, das 8h às 12h.')
  await producerPage.getByRole('button', { name: 'Enviar' }).click()
  await expect(producerPage.getByText('Pode sim, das 8h às 12h.')).toBeVisible()

  // CHAT-02: a resposta chega ao comprador sem recarregar, e a dele aparece como lida.
  await expect(page.getByText('Pode sim, das 8h às 12h.')).toBeVisible({ timeout: 10_000 })
  await expect(page.getByText(/· Lida/)).toBeVisible({ timeout: 10_000 })
  await producerPage.close()
})

test('CHAT-04: pedido cancelado deixa a conversa só para leitura', async ({ page, request }) => {
  const { buyer, orderId } = await orderBetween(request)
  await login(page, buyer.email)
  await page.goto(`/pedidos/${orderId}`)
  await page.getByLabel('Sua mensagem').fill('Preciso cancelar, desculpe.')
  await page.getByRole('button', { name: 'Enviar' }).click()
  await expect(page.getByText('Preciso cancelar, desculpe.')).toBeVisible()

  await page.getByRole('button', { name: 'Cancelar pedido' }).click()
  await page.getByLabel('Motivo para o produtor (opcional)').fill('Comprei em outro lugar.')
  await answerConfirm(page, 'Cancelar pedido')

  await expect(page.getByText('A conversa fica disponível só para leitura.')).toBeVisible({ timeout: 10_000 })
  await expect(page.getByLabel('Sua mensagem')).toHaveCount(0)
  // O motivo fica no histórico do pedido.
  await expect(page.getByText('“Comprei em outro lugar.”')).toBeVisible()
  await expect(page.getByText('Preciso cancelar, desculpe.')).toBeVisible()
})

test('CHAT-05: quem não é parte do pedido não acessa a conversa', async ({ request }) => {
  const { orderId } = await orderBetween(request)
  const intruder = await createProducer(request, 'Sítio Curioso')

  const read = await request.get(`${API}/orders/${orderId}/messages`, {
    headers: { Authorization: `Bearer ${intruder.token}` },
  })
  const send = await request.post(`${API}/orders/${orderId}/messages`, {
    data: { content: 'Vendo mais barato!' },
    headers: { Authorization: `Bearer ${intruder.token}` },
  })

  expect(read.status()).toBe(404)
  expect(send.status()).toBe(404)
})

test('CHAT-09: autor edita e exclui a própria mensagem, e a outra parte vê a mudança', async ({ page, request, browser }) => {
  const { producer, buyer, orderId } = await orderBetween(request)
  await login(page, buyer.email)
  await page.goto(`/pedidos/${orderId}`)
  const chat = page.getByRole('region', { name: 'Conversa' })
  await chat.getByLabel('Sua mensagem').fill('Retiro no sabado')
  await chat.getByLabel('Sua mensagem').press('Enter')

  await chat.getByRole('button', { name: 'Editar mensagem' }).click()
  await expect(chat.getByLabel('Editar mensagem')).toHaveValue('Retiro no sabado')
  await chat.getByLabel('Editar mensagem').fill('Retiro no domingo')
  await chat.getByRole('button', { name: 'Salvar' }).click()
  await expect(chat.getByText('Retiro no domingo')).toBeVisible()
  await expect(chat.getByText(/· editada/)).toBeVisible()

  // A outra parte vê a edição, sem poder mudar a mensagem.
  const producerPage = await browser.newPage()
  await login(producerPage, producer.email)
  await producerPage.goto(`/pedidos/${orderId}`)
  const received = producerPage.getByRole('region', { name: 'Conversa' })
  await expect(received.getByText('Retiro no domingo')).toBeVisible()
  await expect(received.getByRole('button', { name: /(Editar|Excluir) mensagem/ })).toHaveCount(0)

  // Desistir (botão ou Esc) mantém a mensagem.
  await chat.getByRole('button', { name: 'Excluir mensagem' }).click()
  await answerConfirm(page, 'Voltar')
  await chat.getByRole('button', { name: 'Excluir mensagem' }).click()
  await expect(page.getByRole('alertdialog', { name: 'Excluir mensagem?' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('alertdialog')).toHaveCount(0)
  await expect(chat.getByText('Retiro no domingo')).toBeVisible()

  await chat.getByRole('button', { name: 'Excluir mensagem' }).click()
  await answerConfirm(page, 'Excluir')
  await expect(chat.getByText('Mensagem apagada')).toBeVisible()
  await expect(chat.getByRole('button', { name: /(Editar|Excluir) mensagem/ })).toHaveCount(0)
  await expect(received.getByText('Mensagem apagada')).toBeVisible({ timeout: 10_000 })
  await expect(received.getByText('Retiro no domingo')).toHaveCount(0)
  await producerPage.close()
})

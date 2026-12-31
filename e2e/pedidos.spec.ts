import { expect, test } from '@playwright/test'

import { answerConfirm, API, acceptOffer, createBuyer, createDemand, createOffer, createProducer, createProduct, login } from './support'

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
  await expect(page.getByRole('heading', { name: 'Aguardando o produtor aceitar' })).toBeVisible()
  // PED-03: contato só depois do aceite.
  await expect(page.getByText(producer.email)).toHaveCount(0)

  // PED-02: produtor aceita; estoque baixa; contato liberado.
  const producerPage = await browser.newPage()
  await login(producerPage, producer.email)
  await producerPage.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Pedidos' }).click()
  await producerPage.getByText(name).click()
  await expect(producerPage.getByText('Restaurante Pedinte').first()).toBeVisible()
  await producerPage.getByRole('button', { name: 'Aceitar pedido' }).click()
  await answerConfirm(producerPage, 'Aceitar pedido')
  await expect(producerPage.getByText('Aceito').first()).toBeVisible()
  await expect(producerPage.getByText(buyer.email)).toBeVisible()

  await producerPage.goto('/meus-produtos')
  await expect(producerPage.getByRole('listitem').filter({ hasText: name }).getByText(/46 kg/)).toBeVisible()

  // PED-04: produtor marca como pronto; comprador conclui.
  await producerPage.goBack()
  await producerPage.getByRole('button', { name: 'Marcar como pronto' }).click()
  await expect(producerPage.getByText('Pronto').first()).toBeVisible()
  await expect(producerPage.getByRole('heading', { name: 'Aguardando o comprador confirmar que recebeu' })).toBeVisible()
  await expect(producerPage.getByRole('button', { name: 'Concluir pedido' })).toHaveCount(0)
  await producerPage.close()

  await page.goto(orderUrl)
  await expect(page.getByText(producer.email)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Aceitar pedido' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Recebi o pedido' }).click()
  await answerConfirm(page, 'Recebi o pedido')
  await expect(page.getByText('Concluído').first()).toBeVisible()
  await expect(page.getByRole('region', { name: 'Ações do pedido' })).toHaveCount(0)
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

test('PED-09: comprador avalia, edita e exclui; o produtor só vê a avaliação', async ({ page, request, browser }) => {
  const producer = await createProducer(request, 'Sítio Avaliado')
  const productId = await createProduct(request, producer.token, `Cenoura ${Date.now()}`)
  const buyer = await createBuyer(request, 'Restaurante Avaliador')
  const auth = (token: string) => ({ Authorization: `Bearer ${token}` })
  const created = await request.post(`${API}/orders`, {
    data: { productId, quantity: '1', deliveryMethod: 'PICKUP' },
    headers: auth(buyer.token),
  })
  const { order } = (await created.json()) as { order: { id: string } }
  for (const [token, status] of [[producer.token, 'ACCEPTED'], [producer.token, 'READY'], [buyer.token, 'COMPLETED']] as const) {
    const res = await request.patch(`${API}/orders/${order.id}/status`, { data: { status }, headers: auth(token) })
    expect(res.status()).toBe(200)
  }

  await login(page, buyer.email)
  await page.goto(`/pedidos/${order.id}`)
  const panel = page.getByRole('region', { name: 'Avaliação' })
  await panel.getByText('2 estrelas: Ruim').locator('..').click()
  await panel.getByLabel('Comentário (opcional)').fill('Atrasou um pouco')
  await panel.getByRole('button', { name: 'Enviar avaliação' }).click()
  await expect(panel.getByRole('img', { name: 'Nota 2,0 de 5' })).toBeVisible()

  // Editar abre o formulário com o que foi salvo.
  await panel.getByRole('button', { name: 'Editar avaliação' }).click()
  await expect(panel.getByLabel('Comentário (opcional)')).toHaveValue('Atrasou um pouco')
  await panel.getByText('4 estrelas: Bom').locator('..').click()
  await panel.getByLabel('Comentário (opcional)').fill('Resolveu rápido')
  await panel.getByRole('button', { name: 'Salvar alterações' }).click()
  await expect(panel.getByRole('img', { name: 'Nota 4,0 de 5' })).toBeVisible()
  await expect(panel.getByText('Resolveu rápido')).toBeVisible()
  await expect(panel.getByText(/· editada/)).toBeVisible()

  // O produtor vê a avaliação, sem formulário nem botões.
  const producerPage = await browser.newPage()
  await login(producerPage, producer.email)
  await producerPage.goto(`/pedidos/${order.id}`)
  const received = producerPage.getByRole('region', { name: 'Avaliação' })
  await expect(received.getByText('Resolveu rápido')).toBeVisible()
  await expect(received.getByRole('button')).toHaveCount(0)
  await producerPage.close()

  await panel.getByRole('button', { name: 'Excluir avaliação' }).click()
  await answerConfirm(page, 'Excluir')
  await expect(panel.getByRole('button', { name: 'Enviar avaliação' })).toBeVisible()
  await expect(panel.getByText('Resolveu rápido')).toHaveCount(0)
})

test('PED-10: comprar de novo preenche o pedido com preço e estoque de hoje, sem enviar sozinho', async ({ page, request, browser }) => {
  const producer = await createProducer(request, 'Sítio Recompra')
  const productId = await createProduct(request, producer.token, `Repolho ${Date.now()}`) // 50 kg a R$ 6,50
  const buyer = await createBuyer(request, 'Restaurante Fiel')
  const auth = (token: string) => ({ Authorization: `Bearer ${token}` })
  const created = await request.post(`${API}/orders`, {
    data: { productId, quantity: '30', deliveryMethod: 'DELIVERY' },
    headers: auth(buyer.token),
  })
  const { order } = (await created.json()) as { order: { id: string } }
  const card = page.getByRole('region', { name: 'Comprar de novo' })

  await login(page, buyer.email)
  await page.goto(`/pedidos/${order.id}`)
  await expect(page.getByRole('heading', { name: 'Aguardando o produtor aceitar' })).toBeVisible()
  await expect(card).toHaveCount(0)

  for (const [token, status] of [[producer.token, 'ACCEPTED'], [producer.token, 'READY'], [buyer.token, 'COMPLETED']] as const) {
    const res = await request.patch(`${API}/orders/${order.id}/status`, { data: { status }, headers: auth(token) })
    expect(res.status()).toBe(200)
  }
  const patchProduct = async (data: object) => {
    const res = await request.patch(`${API}/products/${productId}`, { data, headers: auth(producer.token) })
    expect(res.status(), await res.text()).toBe(200)
  }
  // Restam 20 kg depois do aceite, e o preço mudou.
  await patchProduct({ price: '7.00' })

  await page.reload()
  await expect(card.getByText(/R\$\s7,00 \/ kg \(neste pedido foi R\$\s6,50 \/ kg\)\. Disponível agora: 20 kg/)).toBeVisible()
  await card.getByRole('link', { name: 'Comprar de novo' }).click()

  const quantity = page.getByLabel(/^Quantidade \(em/)
  await expect(quantity).toHaveValue('20')
  await expect(quantity).toBeFocused()
  await expect(quantity).toBeInViewport()
  await expect(page.getByLabel('Como receber')).toHaveValue('DELIVERY')
  const list = await request.get(`${API}/orders`, { headers: auth(buyer.token) })
  expect(((await list.json()) as { items: unknown[] }).items).toHaveLength(1)

  await quantity.fill('2,5')
  await page.getByRole('button', { name: 'Enviar pedido' }).click()
  await expect(page.getByRole('heading', { name: 'Aguardando o produtor aceitar' })).toBeVisible()
  await expect(page.getByText(/R\$\s17,50/)).toBeVisible()

  // Fora do catálogo, leva ao produtor em vez de abrir uma página de erro.
  await patchProduct({ status: 'INACTIVE' })
  await page.goto(`/pedidos/${order.id}`)
  await expect(card.getByText('Este produto não está mais à venda.')).toBeVisible()
  await card.getByRole('link', { name: 'Ver produtos do produtor' }).click()
  await expect(page.getByRole('heading', { name: 'Sítio Recompra' })).toBeVisible()

  // O produtor não vê o cartão.
  const producerPage = await browser.newPage()
  await login(producerPage, producer.email)
  await producerPage.goto(`/pedidos/${order.id}`)
  await expect(producerPage.getByText('Concluído').first()).toBeVisible()
  await expect(producerPage.getByRole('region', { name: 'Comprar de novo' })).toHaveCount(0)
  await producerPage.close()
})

test('PED-12: "Não recebi" avisa o produtor, que não conclui; o comprador confirma quando chega', async ({ page, request, browser }) => {
  const producer = await createProducer(request, 'Sítio Atrasado')
  const productId = await createProduct(request, producer.token, `Abóbora ${Date.now()}`)
  const buyer = await createBuyer(request, 'Restaurante Esperando')
  const auth = (token: string) => ({ Authorization: `Bearer ${token}` })
  const created = await request.post(`${API}/orders`, {
    data: { productId, quantity: '2', deliveryMethod: 'DELIVERY' },
    headers: auth(buyer.token),
  })
  const { order } = (await created.json()) as { order: { id: string } }
  for (const status of ['ACCEPTED', 'READY']) {
    const res = await request.patch(`${API}/orders/${order.id}/status`, { data: { status }, headers: auth(producer.token) })
    expect(res.status()).toBe(200)
  }

  await login(page, buyer.email)
  await page.goto(`/pedidos/${order.id}`)
  await expect(page.getByText(/o produtor pode concluir a partir de/)).toBeVisible()
  await page.getByRole('button', { name: 'Não recebi' }).click()
  await page.getByRole('alertdialog').getByLabel('O que aconteceu? (opcional)').fill('Ninguém apareceu')
  await answerConfirm(page, 'Não recebi')
  await expect(page.getByRole('heading', { name: 'Você avisou que não recebeu' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Não recebi' })).toHaveCount(0)

  const producerPage = await browser.newPage()
  await login(producerPage, producer.email)
  await producerPage.goto('/pedidos')
  await producerPage.getByRole('listitem').filter({ hasText: 'Não recebido' }).getByRole('link').click()
  await expect(producerPage.getByRole('heading', { name: 'O comprador avisou que não recebeu' })).toBeVisible()
  await expect(producerPage.getByRole('region', { name: 'Histórico do pedido' }).getByText('“Ninguém apareceu”')).toBeVisible()
  await expect(producerPage.getByRole('button', { name: 'Concluir pedido' })).toHaveCount(0)
  await producerPage.close()

  await page.getByRole('button', { name: 'Recebi o pedido' }).click()
  await answerConfirm(page, 'Recebi o pedido')
  await expect(page.getByText('Concluído').first()).toBeVisible()
})

import { expect, test } from '@playwright/test'

import { answerConfirm, createBuyer, createDemand, createOffer, createProducer, daysFromNow, login } from './support'

// Critérios em specs/demandas-ofertas.md

test('DEM-01: comprador publica uma demanda pela interface', async ({ page, request }) => {
  const buyer = await createBuyer(request)
  const productName = `Mandioca ${Date.now()}`
  await login(page, buyer.email)

  await page.goto('/minhas-demandas/nova')
  await page.getByLabel('Produto', { exact: true }).fill(productName)
  await page.getByLabel('Quantidade', { exact: true }).fill('25')
  await page.getByLabel('Preciso até').fill(daysFromNow(7))
  // Cidade vem da lista do IBGE da UF, já preenchida com a do cadastro.
  await expect(page.getByLabel('Cidade de entrega')).toHaveValue('Belo Horizonte')
  await page.getByLabel('UF').selectOption('SP')
  await expect(page.getByLabel('Cidade de entrega')).toHaveValue('')
  await page.getByLabel('Cidade de entrega').selectOption('São Paulo')
  await page.getByRole('button', { name: 'Publicar demanda' }).click()

  await expect(page).toHaveURL(/\/demandas\/[0-9a-f-]{36}$/)
  await expect(page.getByRole('heading', { name: productName })).toBeVisible()
  await expect(page.getByText('São Paulo–SP')).toBeVisible()
  await expect(page.getByText('Nenhuma oferta ainda.')).toBeVisible()
})

test('OFR-01 e OFR-06: produtor envia oferta e não vê o contato antes do aceite', async ({ page, request }) => {
  const buyer = await createBuyer(request, 'Restaurante Sigiloso')
  const productName = `Inhame ${Date.now()}`
  await createDemand(request, buyer.token, productName)
  const producer = await createProducer(request, 'Sítio Ofertante')
  await login(page, producer.email)

  await page.goto('/demandas')
  await page.getByText(productName).click()
  await page.getByLabel(/^Quantidade/).fill('40')
  await page.getByLabel(/^Preço por kg/).fill('6,80')
  await page.getByRole('button', { name: 'Enviar oferta' }).click()

  await expect(page.getByRole('heading', { name: 'Sua oferta' })).toBeVisible()
  await expect(page.getByText('Aguardando resposta')).toBeVisible()
  // OFR-06: o comprador continua anônimo para o produtor.
  await expect(page.getByText('Restaurante Sigiloso')).toHaveCount(0)
  await expect(page.getByText(buyer.email)).toHaveCount(0)
})

test('OFR-03, OFR-04 e OFR-05: comprador aceita uma oferta, a demanda fecha e o contato é liberado às partes', async ({
  page,
  request,
  browser,
}) => {
  const buyer = await createBuyer(request, 'Restaurante Decisor')
  const productName = `Quiabo ${Date.now()}`
  const demandId = await createDemand(request, buyer.token, productName)
  const winner = await createProducer(request, 'Sítio Escolhido')
  const loser = await createProducer(request, 'Sítio Preterido')
  await createOffer(request, winner.token, demandId, '6.80')
  await createOffer(request, loser.token, demandId, '6.90')

  await login(page, buyer.email)
  await page.goto(`/demandas/${demandId}`)
  // OFR-03: o comprador compara as ofertas recebidas.
  await expect(page.getByText('Ofertas recebidas (2)')).toBeVisible()
  // Antes do aceite, nenhum contato aparece.
  await expect(page.getByText(winner.email)).toHaveCount(0)

  const winnerCard = page.getByRole('listitem').filter({ hasText: 'Sítio Escolhido' })
  await winnerCard.getByRole('button', { name: 'Aceitar' }).click()
  await answerConfirm(page, 'Aceitar oferta')

  // OFR-04: demanda encerrada, oferta aceita e a concorrente recusada.
  await expect(winnerCard.getByText('Aceita', { exact: true })).toBeVisible()
  await expect(page.getByRole('listitem').filter({ hasText: 'Sítio Preterido' }).getByText('Não escolhida')).toBeVisible()
  await expect(page.getByText('Encerrada').first()).toBeVisible()
  // OFR-05: o comprador vê o contato do produtor escolhido…
  await expect(winnerCard.getByText(winner.email)).toBeVisible()
  await expect(page.getByText(loser.email)).toHaveCount(0)

  // …e o produtor escolhido vê o do comprador.
  const producerPage = await browser.newPage()
  await login(producerPage, winner.email)
  await producerPage.goto('/minhas-ofertas')
  await expect(producerPage.getByText(buyer.email)).toBeVisible()
  await producerPage.close()

  // O produtor não escolhido continua sem o contato.
  const loserPage = await browser.newPage()
  await login(loserPage, loser.email)
  await loserPage.goto('/minhas-ofertas')
  await expect(loserPage.getByText('Não escolhida')).toBeVisible()
  await expect(loserPage.getByText(buyer.email)).toHaveCount(0)
  await loserPage.close()
})

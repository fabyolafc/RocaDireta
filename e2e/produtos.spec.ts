import { expect, test } from '@playwright/test'

import { createProducer, createProduct, login } from './support'

// Critérios em specs/produtos.md

test('PRD-01: produtor publica um produto e ele aparece no catálogo público', async ({ page, request, browser }) => {
  const producer = await createProducer(request, 'Sítio Catálogo')
  const name = `Abobrinha ${Date.now()}`
  await login(page, producer.email)

  await page.goto('/meus-produtos/novo')
  await page.getByLabel('Nome do produto').fill(name)
  await page.getByLabel('Categoria').selectOption({ label: 'Hortaliças' })
  await page.getByLabel(/Quantidade disponível/).fill('30')
  await page.getByLabel('Preço (R$)').fill('4,90')
  await page.getByRole('button', { name: 'Publicar produto' }).click()
  // Depois de publicar, segue para a edição, que convida a adicionar fotos (FOTO-01).
  await expect(page).toHaveURL(/\/meus-produtos\/[0-9a-f-]{36}\/editar$/)
  await expect(page.getByText('Produto publicado!')).toBeVisible()

  // Visitante sem login, em outra sessão do navegador.
  const visitor = await browser.newPage()
  await visitor.goto('/produtos')
  await visitor.getByLabel('Buscar produto').fill(name)
  await visitor.getByRole('button', { name: 'Buscar' }).click()
  await expect(visitor.getByText(name)).toBeVisible()
  await expect(visitor.getByText('R$ 4,90').first()).toBeVisible()
  await visitor.close()
})

test('PRD-02: produto desativado some do catálogo público', async ({ page, request, browser }) => {
  const producer = await createProducer(request, 'Sítio Desativa')
  const name = `Chuchu ${Date.now()}`
  await createProduct(request, producer.token, name)
  await login(page, producer.email)

  await page.goto('/meus-produtos')
  const card = page.getByRole('listitem').filter({ hasText: name })
  await card.getByRole('button', { name: 'Desativar' }).click()
  await expect(card.getByRole('button', { name: 'Reativar' })).toBeVisible()

  const visitor = await browser.newPage()
  await visitor.goto('/produtos')
  await visitor.getByLabel('Buscar produto').fill(name)
  await visitor.getByRole('button', { name: 'Buscar' }).click()
  await expect(visitor.getByText(/nenhum produto/i)).toBeVisible()
  await expect(visitor.getByText(name)).toHaveCount(0)
  await visitor.close()
})

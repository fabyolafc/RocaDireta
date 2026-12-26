import { expect, test } from '@playwright/test'

import { createProducer, createProduct, login, photoPng } from './support'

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
  // FOTO-01: a foto é escolhida no próprio cadastro e enviada ao publicar.
  await page.getByLabel('Adicionar foto').setInputFiles({ name: 'abobrinha.png', mimeType: 'image/png', buffer: photoPng() })
  await expect(page.getByRole('img', { name: 'Foto 1 escolhida' })).toBeVisible()
  await page.getByRole('button', { name: 'Publicar produto' }).click()
  await expect(page).toHaveURL(/\/produtos\/[0-9a-f-]{36}$/)
  const photo = page.getByRole('img', { name: `Foto de ${name}` })
  await expect(photo).toBeVisible()
  await expect.poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0)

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

test('PRD-06: no celular, nome comprido da propriedade não corta o cartão nem rola a página de lado', async ({
  page,
  request,
}) => {
  const producer = await createProducer(request, 'Sítio Nossa Senhora Aparecida das Águas Claras do Vale Verde')
  const name = `Chuchu ${Date.now()}`
  await createProduct(request, producer.token, name)
  await page.setViewportSize({ width: 360, height: 740 })

  await page.goto(`/produtos?q=${encodeURIComponent(name)}`)
  const card = page.getByRole('listitem').filter({ hasText: name })
  await expect(card).toBeVisible()

  const box = await card.boundingBox()
  expect(box!.x + box!.width).toBeLessThanOrEqual(360)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
})

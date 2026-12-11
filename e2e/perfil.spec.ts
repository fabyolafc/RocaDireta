import { expect, test } from '@playwright/test'

import { accountMenuButton, createBuyer, createProducer, createProduct, login } from './support'

// Critérios em specs/perfil-conversas.md

test('PERF-01: comprador edita nome, telefone e cidade na própria conta', async ({ page, request }) => {
  const buyer = await createBuyer(request, 'Restaurante Antigo')
  await login(page, buyer.email)
  await page.goto('/minha-conta')
  await page.getByRole('button', { name: 'Editar dados' }).click()

  await page.getByLabel('Nome').fill('Restaurante Renovado')
  await page.getByLabel('Telefone (opcional)').fill('(31) 98888-7777')
  await page.getByLabel('UF').selectOption('SP')
  await page.getByLabel('Cidade').selectOption('Campinas')
  await page.getByRole('button', { name: 'Salvar alterações' }).click()

  await expect(page.getByText('Dados atualizados.')).toBeVisible()
  await expect(page.getByRole('main').getByText('Restaurante Renovado', { exact: true })).toBeVisible()
  // A navbar também mostra o nome novo, no botão do perfil.
  await expect(accountMenuButton(page)).toContainText('Restaurante Renovado')
  await expect(page.getByText('Campinas – SP')).toBeVisible()
  await expect(page.getByText('(31) 98888-7777')).toBeVisible()
})

test('PERF-02: produto mostra o primeiro nome e a apresentação do produtor', async ({ page, request }) => {
  const producer = await createProducer(request, 'Sítio Perfil')
  const productId = await createProduct(request, producer.token, `Abóbora ${Date.now()}`)
  await login(page, producer.email)
  await page.goto('/minha-conta')
  await page.getByRole('button', { name: 'Editar dados' }).click()
  await page.getByLabel('Sobre a propriedade (opcional)').fill('Plantamos sem veneno desde 2010.')
  await page.getByRole('button', { name: 'Salvar alterações' }).click()
  await expect(page.getByText('Dados atualizados.')).toBeVisible()

  await page.goto(`/produtos/${productId}`)
  const about = page.getByRole('region', { name: 'Sobre o produtor' })
  await expect(about.getByText('Sítio Perfil')).toBeVisible()
  await expect(about.getByText('Plantamos sem veneno desde 2010.')).toBeVisible()
  await expect(about.getByText(/no RoçaDireta desde/)).toBeVisible()
})

test('CAT-CIDADE: catálogo filtra pela cidade escolhida na UF', async ({ page, request }) => {
  const producer = await createProducer(request, 'Sítio Cidade') // Betim–MG
  const name = `Jiló ${Date.now()}`
  await createProduct(request, producer.token, name)

  await page.goto('/produtos')
  await page.getByLabel('UF').selectOption('MG')
  await page.getByLabel('Cidade').selectOption('Betim')
  await expect(page).toHaveURL(/city=Betim/)
  await expect(page.getByText(name)).toBeVisible()

  await page.getByLabel('Cidade').selectOption('Contagem')
  await expect(page.getByText(name)).toHaveCount(0)
})

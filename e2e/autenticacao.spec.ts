import { expect, test } from '@playwright/test'

import { PASSWORD, createBuyer, createProducer, login, uniqueEmail } from './support'

// Critérios em specs/autenticacao.md

test('AUT-01: quem compra se cadastra pela interface e cai na própria conta', async ({ page }) => {
  await page.goto('/cadastro')
  await page.getByText('Comprar', { exact: true }).click()
  await page.getByLabel('Seu nome ou nome do estabelecimento').fill('Mercearia da Praça')
  await page.getByLabel('E-mail').fill(uniqueEmail('cadastro'))
  await page.getByLabel('Senha').fill(PASSWORD)
  await page.getByLabel('Cidade').fill('Contagem')
  await page.getByLabel('UF').selectOption('MG')
  await page.getByRole('button', { name: 'Criar conta' }).click()

  await expect(page).toHaveURL(/\/minha-conta$/)
  await expect(page.getByText('Mercearia da Praça').first()).toBeVisible()
  await expect(page.getByRole('button', { name: 'Sair' })).toBeVisible()
})

test('AUT-02: cadastro de produtor sem nome da propriedade é recusado', async ({ page }) => {
  await page.goto('/cadastro')
  await page.getByText('Vender', { exact: true }).click()
  await page.getByLabel('Seu nome').fill('Ana Produtora')
  await page.getByLabel('E-mail').fill(uniqueEmail('sem-sitio'))
  await page.getByLabel('Senha').fill(PASSWORD)
  await page.getByLabel('Cidade').fill('Betim')
  await page.getByLabel('UF').selectOption('MG')
  await page.getByRole('button', { name: 'Criar conta' }).click()

  await expect(page.getByText('Informe o nome da propriedade.')).toBeVisible()
  await expect(page).toHaveURL(/\/cadastro$/)
})

test('AUT-03: senha errada mostra erro genérico e não entra', async ({ page, request }) => {
  const buyer = await createBuyer(request)
  await page.goto('/entrar')
  await page.getByLabel('E-mail').fill(buyer.email)
  await page.getByLabel('Senha').fill('senha-errada-000')
  await page.getByRole('button', { name: 'Entrar' }).click()

  await expect(page.getByText('E-mail ou senha inválidos.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Sair' })).toHaveCount(0)
})

test('AUT-04: área logada sem sessão leva para a tela de entrar', async ({ page }) => {
  await page.goto('/minhas-demandas')
  await expect(page).toHaveURL(/\/entrar$/)
})

test('AUT-05: comprador não acessa a área de produtos do produtor', async ({ page, request }) => {
  const buyer = await createBuyer(request)
  await login(page, buyer.email)
  await page.goto('/meus-produtos')
  await expect(page.getByText('Esta área não está disponível para o seu tipo de conta.')).toBeVisible()
})

test('AUT-05: produtor não acessa a área de demandas do comprador', async ({ page, request }) => {
  const producer = await createProducer(request)
  await login(page, producer.email)
  await page.goto('/minhas-demandas/nova')
  await expect(page.getByText('Esta área não está disponível para o seu tipo de conta.')).toBeVisible()
})

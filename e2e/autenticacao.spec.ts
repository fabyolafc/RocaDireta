import { expect, test } from '@playwright/test'

import { PASSWORD, accountMenuButton, createBuyer, createProducer, login, uniqueEmail } from './support'

// Critérios em specs/autenticacao.md

test('AUT-01: quem compra se cadastra, escolhe a cidade da UF, vai para o login e depois para o início', async ({ page }) => {
  const email = uniqueEmail('cadastro')
  await page.goto('/cadastro')
  await page.getByText('Comprar', { exact: true }).click()
  await page.getByLabel('Seu nome ou nome do estabelecimento').fill('Mercearia da Praça')
  await page.getByLabel('E-mail').fill(email)
  await page.getByLabel('Senha').fill(PASSWORD)
  await page.getByLabel('UF').selectOption('MG')
  // A lista de cidades vem da UF escolhida: Campinas (SP) não aparece em MG.
  await expect(page.getByLabel('Cidade', { exact: true }).locator('option', { hasText: 'Contagem' })).toHaveCount(1)
  await expect(page.getByLabel('Cidade', { exact: true }).locator('option', { hasText: 'Campinas' })).toHaveCount(0)
  await page.getByLabel('Cidade', { exact: true }).selectOption('Contagem')
  await page.getByLabel(/Li e aceito os Termos de uso/).check()
  await page.getByRole('button', { name: 'Criar conta' }).click()

  await expect(page).toHaveURL(/\/entrar$/)
  await expect(page.getByText('Conta criada! Agora entre com seu e-mail e senha.')).toBeVisible()
  await expect(page.getByLabel('E-mail')).toHaveValue(email)
  await page.getByLabel('Senha').fill(PASSWORD)
  await page.getByRole('button', { name: 'Entrar' }).click()

  await expect(page).toHaveURL(/\/$/)
  await expect(accountMenuButton(page)).toBeVisible()
})

test('AUT-02: cadastro de produtor sem nome da propriedade é recusado', async ({ page }) => {
  await page.goto('/cadastro')
  await page.getByText('Vender', { exact: true }).click()
  await page.getByLabel('Seu nome').fill('Ana Produtora')
  await page.getByLabel('E-mail').fill(uniqueEmail('sem-sitio'))
  await page.getByLabel('Senha').fill(PASSWORD)
  await page.getByLabel('UF').selectOption('MG')
  await page.getByLabel('Cidade', { exact: true }).selectOption('Betim')
  await page.getByRole('button', { name: 'Criar conta' }).click()

  await expect(page.getByText('Informe o nome da propriedade.')).toBeVisible()
  await expect(page).toHaveURL(/\/cadastro$/)
})

test('AUT-07: cadastro sem aceitar os termos é recusado; os termos e a política abrem sem login', async ({ page }) => {
  await page.goto('/cadastro')
  await page.getByText('Comprar', { exact: true }).click()
  await page.getByLabel('Seu nome ou nome do estabelecimento').fill('Mercearia Sem Aceite')
  await page.getByLabel('E-mail').fill(uniqueEmail('sem-aceite'))
  await page.getByLabel('Senha').fill(PASSWORD)
  await page.getByLabel('UF').selectOption('MG')
  await page.getByLabel('Cidade', { exact: true }).selectOption('Contagem')
  await page.getByRole('button', { name: 'Criar conta' }).click()

  await expect(page.getByText('Para criar a conta, aceite os Termos de uso e a Política de privacidade.')).toBeVisible()
  await expect(page).toHaveURL(/\/cadastro$/)

  await page.goto('/termos')
  await expect(page.getByRole('heading', { name: 'Termos de uso', level: 1 })).toBeVisible()
  await expect(page.getByText(/não verifica o registro/)).toBeVisible()
  await page.goto('/privacidade')
  await expect(page.getByRole('heading', { name: 'Política de privacidade', level: 1 })).toBeVisible()
})

test('AUT-03: senha errada mostra erro genérico e não entra', async ({ page, request }) => {
  const buyer = await createBuyer(request)
  await page.goto('/entrar')
  await page.getByLabel('E-mail').fill(buyer.email)
  await page.getByLabel('Senha').fill('senha-errada-000')
  await page.getByRole('button', { name: 'Entrar' }).click()

  await expect(page.getByText('E-mail ou senha inválidos.')).toBeVisible()
  await expect(accountMenuButton(page)).toHaveCount(0)
})

test('AUT-04: área logada sem sessão leva para entrar e, depois do login, volta para ela', async ({ page, request }) => {
  const buyer = await createBuyer(request)
  await page.goto('/minhas-demandas')
  await expect(page).toHaveURL(/\/entrar$/)
  await page.getByLabel('E-mail').fill(buyer.email)
  await page.getByLabel('Senha').fill(PASSWORD)
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page).toHaveURL(/\/minhas-demandas$/)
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

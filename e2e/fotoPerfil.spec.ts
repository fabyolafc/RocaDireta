import { expect, test } from '@playwright/test'

import { API, PASSWORD, PHOTO_SECRET, createProduct, login, photoPng, uniqueEmail } from './support'

// Critérios em specs/perfil-conversas.md (PERF-03 e PERF-04).

test('PERF-03 e PERF-04: produtor se cadastra com foto e slogan, que aparecem no produto', async ({ page, request }) => {
  const email = uniqueEmail('foto')
  await page.goto('/cadastro')
  await page.getByText('Vender', { exact: true }).click()
  await page.getByLabel('Escolher foto').setInputFiles({ name: 'eu.png', mimeType: 'image/png', buffer: photoPng() })
  await expect(page.getByRole('img', { name: 'Sua foto de perfil' })).toBeVisible()
  await page.getByLabel('Seu nome').fill('Ana Fotografada')
  await page.getByLabel('Nome da propriedade').fill('Sítio da Foto')
  await page.getByLabel('Slogan (opcional)').fill('Colhido hoje, na sua mesa amanhã')
  await page.getByLabel('E-mail').fill(email)
  await page.getByLabel('Senha').fill(PASSWORD)
  await page.getByLabel('UF').selectOption('MG')
  await page.getByLabel('Cidade', { exact: true }).selectOption('Contagem')
  await page.getByLabel(/Li e aceito os Termos de uso/).check()
  await page.getByRole('button', { name: 'Criar conta' }).click()
  await expect(page.getByText('Conta criada! Agora entre com seu e-mail e senha.')).toBeVisible()
  await expect(page.getByText(/foto de perfil não foi enviada/)).toHaveCount(0)

  await login(page, email)
  await page.goto('/minha-conta')
  const avatar = page.getByRole('img', { name: 'Sua foto de perfil' })
  await expect(avatar).toBeVisible()
  const src = await avatar.getAttribute('src')
  expect(src).toMatch(/\/avatars\/[0-9a-f-]{36}$/)
  // A foto guardada não traz os metadados (GPS) do arquivo original.
  const file = await request.get(src ?? '')
  expect(file.status()).toBe(200)
  expect((await file.body()).toString('latin1')).not.toContain(PHOTO_SECRET)
  await expect(page.getByText('Colhido hoje, na sua mesa amanhã')).toBeVisible()

  // A página do produto mostra a foto e o slogan de quem vende.
  const res = await request.post(`${API}/auth/login`, { data: { email, password: PASSWORD } })
  const { token } = (await res.json()) as { token: string }
  const productId = await createProduct(request, token, 'Couve da Foto')
  await page.goto(`/produtos/${productId}`)
  const producerCard = page.getByRole('region', { name: 'Sobre o produtor' })
  await expect(producerCard.getByText('“Colhido hoje, na sua mesa amanhã”')).toBeVisible()
  await expect(producerCard.locator(`img[src="${src}"]`)).toBeVisible()

  // No cartão do catálogo, a foto do vendedor aparece junto com o nome.
  await page.goto('/produtos?q=Couve%20da%20Foto')
  const card = page.getByRole('link', { name: /Couve da Foto/ })
  await expect(card.getByText('Vendido por Ana')).toBeVisible()
  await expect(card.locator(`img[src="${src}"]`)).toBeVisible()
})

test('PERF-03: foto trocada e removida em Minha conta', async ({ page, request }) => {
  const email = uniqueEmail('troca-foto')
  await request.post(`${API}/auth/register`, {
    data: { name: 'Bia Sem Foto', email, password: PASSWORD, city: 'Belo Horizonte', state: 'MG', role: 'BUYER', acceptTerms: true },
  })
  await login(page, email)
  await page.goto('/minha-conta')

  await expect(page.getByRole('img', { name: 'Sua foto de perfil' })).toHaveCount(0)
  await page.getByLabel('Escolher foto').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: photoPng() })
  const avatar = page.getByRole('img', { name: 'Sua foto de perfil' })
  await expect(avatar).toHaveAttribute('src', /\/avatars\//)
  const first = await avatar.getAttribute('src')

  await page.getByLabel('Trocar foto').setInputFiles({ name: 'b.png', mimeType: 'image/png', buffer: photoPng() })
  await expect(avatar).not.toHaveAttribute('src', first ?? '')

  await page.getByRole('button', { name: 'Remover' }).click()
  await expect(page.getByRole('img', { name: 'Sua foto de perfil' })).toHaveCount(0)
})

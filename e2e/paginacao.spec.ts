import { expect, test } from '@playwright/test'

import { API, createDemand, createBuyer, createProducer, createProduct, login } from './support'

// Critérios em specs/navegacao.md (NAV-10). A página tem 20 itens.

test('NAV-10: meus produtos em páginas, com voltar, foco no início e página inexistente', async ({ page, request }) => {
  const producer = await createProducer(request, 'Sítio Paginado')
  const names = Array.from({ length: 21 }, (_, i) => `Couve lote ${i + 1}`)
  let lastId = ''
  for (const name of names) lastId = await createProduct(request, producer.token, name)

  await login(page, producer.email)
  await page.goto('/meus-produtos')
  const items = page.getByRole('main').getByRole('listitem')
  const nav = page.getByRole('navigation', { name: 'Paginação' })
  await expect(items).toHaveCount(20)
  await expect(nav).toContainText('Página 1 de 2')
  await expect(nav.getByRole('button', { name: 'Anterior' })).toBeDisabled()

  await nav.getByRole('button', { name: 'Próxima' }).click()
  await expect(page).toHaveURL(/\/meus-produtos\?page=2$/)
  // O mais antigo ficou sozinho na segunda página.
  await expect(items).toHaveCount(1)
  await expect(items).toContainText('Couve lote 1')
  await expect(page.locator('#conteudo')).toBeFocused()
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
  await expect(nav.getByRole('button', { name: 'Próxima' })).toBeDisabled()

  await page.goBack()
  await expect(nav).toContainText('Página 1 de 2')
  await expect(items).toHaveCount(20)

  // Link antigo para uma página que não existe: vai para a última.
  await page.goto('/meus-produtos?page=9')
  await expect(page).toHaveURL(/\?page=2$/)
  await expect(items).toHaveCount(1)
  await page.goto('/meus-produtos?page=abc')
  await expect(nav).toContainText('Página 1 de 2')

  // Desativar manda o produto para depois dos ativos, e a tela avisa.
  await items.filter({ hasText: 'Couve lote 21' }).getByRole('button', { name: 'Desativar' }).click()
  await expect(page.getByText('“Couve lote 21” foi desativado.')).toBeVisible()
  await expect(items).toHaveCount(20)
  await expect(items.filter({ hasText: 'Couve lote 21' })).toHaveCount(0)
  await nav.getByRole('button', { name: 'Próxima' }).click()
  // Espera a troca de página antes de olhar o conteúdo.
  await expect(nav).toContainText('Página 2 de 2')
  await expect(items).toHaveCount(1)
  await expect(items).toContainText('Couve lote 21')

  // Perfil público: 20 ativos cabem numa página; com 21, aparece a segunda.
  await createProduct(request, producer.token, 'Couve lote 22')
  const { product } = (await (await request.get(`${API}/products/${lastId}`, {
    headers: { Authorization: `Bearer ${producer.token}` },
  })).json()) as { product: { producer: { id: string } } }
  await page.goto(`/produtores/${product.producer.id}`)
  await expect(nav).toContainText('Página 1 de 2')
  await nav.getByRole('button', { name: 'Próxima' }).click()
  await expect(nav).toContainText('Página 2 de 2')
  await expect(page.getByRole('heading', { name: 'Produtos disponíveis' })).toBeFocused()
  await expect(page.getByRole('heading', { name: 'Produtos disponíveis' })).toBeInViewport()
})

test('NAV-10: minhas demandas em páginas; lista pequena não mostra paginação', async ({ page, request }) => {
  const buyer = await createBuyer(request, 'Mercado Paginado')
  await createDemand(request, buyer.token, 'Inhame 1')
  await login(page, buyer.email)
  await page.goto('/minhas-demandas')
  const nav = page.getByRole('navigation', { name: 'Paginação' })
  await expect(page.getByText('Inhame 1')).toBeVisible()
  await expect(nav).toHaveCount(0)

  for (let i = 2; i <= 21; i++) await createDemand(request, buyer.token, `Inhame ${i}`)
  await page.reload()
  await expect(nav).toContainText('Página 1 de 2')
  await nav.getByRole('button', { name: 'Próxima' }).click()
  await expect(nav).toContainText('Página 2 de 2')
  await expect(page.getByText(/^Inhame \d+$/)).toHaveCount(1)
})

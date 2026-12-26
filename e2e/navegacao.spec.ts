import { expect, test } from '@playwright/test'

import { accountMenuButton, API, createBuyer, createDemand, createProducer, createProduct, login, logout } from './support'

// Critérios em specs/navegacao.md

test.describe('no celular', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('NAV-01: menu abre pelo botão, fecha com Esc e ao navegar', async ({ page }) => {
    await page.goto('/')
    const menuButton = page.getByRole('button', { name: 'Menu' })
    await expect(menuButton).toHaveAttribute('aria-expanded', 'false')
    await expect(page.getByRole('navigation', { name: 'Principal' })).toBeHidden()

    await menuButton.click()
    await expect(menuButton).toHaveAttribute('aria-expanded', 'true')
    await page.keyboard.press('Escape')
    await expect(page.getByRole('navigation', { name: 'Menu' })).toHaveCount(0)

    await menuButton.click()
    await page.getByRole('navigation', { name: 'Menu' }).getByRole('link', { name: 'Produtos' }).click()
    await expect(page).toHaveURL(/\/produtos$/)
    await expect(page.getByRole('navigation', { name: 'Menu' })).toHaveCount(0)
  })

  test('NAV-02: comprador vê os próprios atalhos e consegue sair pelo menu', async ({ page, request }) => {
    const buyer = await createBuyer(request, 'Restaurante Celular')
    await page.setViewportSize({ width: 1280, height: 800 })
    await login(page, buyer.email)
    await page.setViewportSize({ width: 390, height: 844 })

    await page.getByRole('button', { name: 'Menu' }).click()
    const menu = page.getByRole('navigation', { name: 'Menu' })
    await expect(menu.getByRole('link', { name: 'Minhas demandas' })).toBeVisible()
    await expect(menu.getByRole('link', { name: 'Meus produtos' })).toHaveCount(0)
    await menu.getByRole('button', { name: 'Sair' }).click()
    await page.getByRole('button', { name: 'Menu' }).click()
    await expect(page.getByRole('navigation', { name: 'Menu' }).getByRole('link', { name: 'Entrar' })).toBeVisible()
  })
})

test('NAV-03: página inicial mostra produtos reais do catálogo e a busca leva ao catálogo filtrado', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Comida fresca, direto de quem planta.' })).toBeVisible()
  await page.getByLabel('O que você procura?').fill('alface')
  await page.getByLabel('O que você procura?').press('Enter')
  await expect(page).toHaveURL(/\/produtos\?q=alface$/)
  await expect(page.getByLabel('Buscar produto')).toHaveValue('alface')
})

test('NAV-06: o nome do perfil na navbar abre "Acessar conta" e "Sair"', async ({ page, request }) => {
  const buyer = await createBuyer(request, 'Padaria do Menu')
  await login(page, buyer.email)

  const account = accountMenuButton(page)
  await expect(account).toContainText('Padaria do Menu')
  await expect(page.getByRole('link', { name: 'Acessar conta' })).toHaveCount(0)

  await account.click()
  await expect(account).toHaveAttribute('aria-expanded', 'true')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('link', { name: 'Acessar conta' })).toHaveCount(0)
  await expect(account).toBeFocused()

  await account.click()
  await page.getByRole('link', { name: 'Acessar conta' }).click()
  await expect(page).toHaveURL(/\/minha-conta$/)
  await expect(page.getByRole('link', { name: 'Acessar conta' })).toHaveCount(0)

  await logout(page)
  await expect(page.getByRole('link', { name: 'Entrar' }).first()).toBeVisible()
})

test('NAV-07: página nova abre no topo com foco no conteúdo; voltar devolve a posição', async ({ page }) => {
  const scrollY = () => page.evaluate(() => window.scrollY)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/termos')
  await page.evaluate(() => window.scrollTo(0, 1500))
  await expect.poll(scrollY).toBe(1500)

  // Clique sem rolagem automática do Playwright, para a posição de saída ser a que definimos.
  await page.getByRole('contentinfo').getByRole('link', { name: 'Privacidade' }).dispatchEvent('click')
  await expect(page.getByRole('heading', { level: 1, name: 'Política de privacidade' })).toBeVisible()
  await expect.poll(scrollY).toBe(0)
  await expect(page.locator('#conteudo')).toBeFocused()

  await page.goBack()
  await expect(page.getByRole('heading', { level: 1, name: 'Termos de uso' })).toBeVisible()
  await expect.poll(scrollY).toBe(1500)
})

test('NAV-07: mudar a ordenação do catálogo não rola a tela', async ({ page }) => {
  await page.goto('/produtos')
  const sort = page.getByLabel('Ordenar')
  await expect(sort).toBeVisible()
  await page.evaluate(() => window.scrollTo(0, 120))
  await sort.selectOption({ index: 1 })
  await expect(page).toHaveURL(/sort=/)
  expect(await page.evaluate(() => window.scrollY)).toBe(120)
})

test('NAV-08: cada página tem título próprio, e item inexistente tem h1', async ({ page, request }) => {
  const producer = await createProducer(request)
  const productId = await createProduct(request, producer.token, 'Quiabo do título')

  await page.goto('/')
  await expect(page).toHaveTitle('RoçaDireta — Do produtor para quem compra')
  await page.goto('/entrar')
  await expect(page).toHaveTitle('Entrar | RoçaDireta')
  await page.goto(`/produtos/${productId}`)
  await expect(page).toHaveTitle('Quiabo do título | RoçaDireta')

  await page.goto('/produtos/00000000-0000-4000-8000-000000000000')
  await expect(page.getByRole('heading', { level: 1, name: 'Produto não encontrado' })).toBeVisible()
  await expect(page).toHaveTitle('RoçaDireta — Do produtor para quem compra')
})

test('NAV-09: carregamento demorado avisa que o servidor está acordando', async ({ page }) => {
  let release = () => {}
  const waiting = new Promise<void>((resolve) => (release = resolve))
  await page.route('**/products?*', async (route) => {
    await waiting
    await route.continue()
  })
  const notice = page.getByText('O servidor estava em repouso e está acordando.')

  await page.goto('/produtos')
  await expect(page.getByText('Buscando produtos…')).toBeAttached()
  await expect(notice).toHaveCount(0)
  await expect(notice).toBeVisible({ timeout: 12_000 })

  release()
  await expect(notice).toHaveCount(0)
})

test('NAV-11: produtor com avisos de mensagem não tem rolagem lateral em nenhuma largura', async ({ page, request }) => {
  const producer = await createProducer(request, 'Sítio de Nome Bem Comprido da Serra')
  const buyer = await createBuyer(request, 'Restaurante Largura')
  await createDemand(request, buyer.token, 'Tomate da largura')
  const productId = await createProduct(request, producer.token, 'Couve da largura')
  const headers = { Authorization: `Bearer ${buyer.token}` }
  // Uma dúvida e uma mensagem de pedido: os dois avisos alargam o menu.
  const opened = await request.post(`${API}/conversations`, { headers, data: { productId } })
  const { conversation } = (await opened.json()) as { conversation: { id: string } }
  const ordered = await request.post(`${API}/orders`, { headers, data: { productId, quantity: '2', deliveryMethod: 'PICKUP' } })
  const { order } = (await ordered.json()) as { order: { id: string } }
  for (const path of [`conversations/${conversation.id}`, `orders/${order.id}`]) {
    const sent = await request.post(`${API}/${path}/messages`, { headers, data: { content: 'Tem hoje?' } })
    expect(sent.status()).toBe(201)
  }

  await login(page, producer.email)
  await page.goto('/')
  await expect(page.getByRole('link', { name: /Ver demandas/ })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Principal' }).getByText('mensagens não lidas')).toHaveCount(2)
  for (const width of [320, 360, 768, 1024, 1279, 1280, 1440]) {
    await page.setViewportSize({ width, height: 800 })
    await expect(page.getByRole('button', { name: 'Menu', exact: true })).toBeVisible({ visible: width < 1280 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `largura ${width}`).toBeLessThanOrEqual(width)
  }
})

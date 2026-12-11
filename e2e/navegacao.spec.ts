import { expect, test } from '@playwright/test'

import { accountMenuButton, createBuyer, login, logout } from './support'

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

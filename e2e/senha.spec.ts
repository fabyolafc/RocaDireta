import { expect, test, type APIRequestContext } from '@playwright/test'

import { API, PASSWORD, createBuyer, login } from './support'

// Critérios em specs/senha.md
// O servidor de e2e guarda os e-mails em memória; a rota /__test__/last-email
// (só dele) devolve o último e-mail enviado para um endereço.

const NEW_PASSWORD = 'senha-nova-e2e-456'

async function resetLink(request: APIRequestContext, email: string): Promise<string> {
  let text = ''
  await expect(async () => {
    const res = await request.get(`${API}/__test__/last-email?to=${encodeURIComponent(email)}`)
    expect(res.status()).toBe(200)
    text = ((await res.json()) as { text: string }).text
  }).toPass({ timeout: 5000 })
  const match = text.match(/http:\/\/localhost:\d+(\/redefinir-senha#token=[A-Za-z0-9_-]{43})/)
  if (!match?.[1]) throw new Error('link de redefinição não encontrado no e-mail')
  return match[1]
}

test('SEN-01 a SEN-03: esqueci a senha, recebo o link, troco e o link não vale de novo', async ({ page, request }) => {
  const buyer = await createBuyer(request, 'Restaurante Esquecido')

  await page.goto('/entrar')
  await page.getByRole('link', { name: 'Esqueci minha senha' }).click()
  await page.getByLabel('E-mail').fill(buyer.email)
  await page.getByRole('button', { name: 'Enviar link' }).click()
  await expect(page.getByText(/enviamos um link para criar uma senha nova/)).toBeVisible()

  const link = await resetLink(request, buyer.email)
  await page.goto(link)
  // O token sai da barra de endereço assim que a página abre.
  await expect(page).toHaveURL(/\/redefinir-senha$/)
  await page.getByLabel('Nova senha', { exact: true }).fill(NEW_PASSWORD)
  await page.getByLabel('Confirme a nova senha').fill(NEW_PASSWORD)
  await page.getByRole('button', { name: 'Salvar senha nova' }).click()

  await expect(page.getByText('Senha alterada! Entre com a senha nova.')).toBeVisible()
  await page.getByLabel('E-mail').fill(buyer.email)
  await page.getByLabel('Senha').fill(NEW_PASSWORD)
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page.getByRole('button', { name: 'Sair' })).toBeVisible()

  // Mesmo link de novo: recusado, com opção de pedir outro.
  await page.getByRole('button', { name: 'Sair' }).click()
  await page.goto(link)
  await page.getByLabel('Nova senha', { exact: true }).fill('mais-uma-senha-789')
  await page.getByLabel('Confirme a nova senha').fill('mais-uma-senha-789')
  await page.getByRole('button', { name: 'Salvar senha nova' }).click()
  await expect(page.getByText(/Este link é inválido ou expirou/)).toBeVisible()
  await expect(page.getByRole('link', { name: 'Pedir um novo link' })).toBeVisible()
})

test('SEN-05: troca de senha em Minha conta exige a senha atual', async ({ page, request }) => {
  const buyer = await createBuyer(request, 'Restaurante Trocador')
  await login(page, buyer.email)
  await page.goto('/minha-conta')

  await page.getByRole('button', { name: 'Alterar senha' }).click()
  await page.getByLabel('Senha atual').fill('senha-errada-000')
  await page.getByLabel('Nova senha', { exact: true }).fill(NEW_PASSWORD)
  await page.getByLabel('Confirme a nova senha').fill(NEW_PASSWORD)
  await page.getByRole('button', { name: 'Salvar nova senha' }).click()
  await expect(page.getByText('Senha atual incorreta.')).toBeVisible()

  await page.getByLabel('Senha atual').fill(PASSWORD)
  await page.getByRole('button', { name: 'Salvar nova senha' }).click()
  await expect(page.getByText('Senha alterada com sucesso.')).toBeVisible()

  const res = await request.post(`${API}/auth/login`, { data: { email: buyer.email, password: NEW_PASSWORD } })
  expect(res.status()).toBe(200)
})

import { expect, test } from '@playwright/test'

import { PASSWORD, createBuyer, login } from './support'

// Critérios em specs/perfil-conversas.md (PRIV-01 e PRIV-02).

test('PRIV-01 e PRIV-02: baixa os próprios dados e exclui a conta com a senha', async ({ page, request }) => {
  const buyer = await createBuyer(request, 'Mercearia Que Sai')
  await login(page, buyer.email)
  await page.goto('/minha-conta')

  const { readFile } = await import('node:fs/promises')

  // PRIV-01: PDF legível, com o nome da pessoa.
  const pdfPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Baixar meus dados' }).click()
  const pdf = await pdfPromise
  expect(pdf.suggestedFilename()).toBe('meus-dados-rocadireta.pdf')
  const pdfBytes = await readFile(await pdf.path())
  expect(pdfBytes.subarray(0, 5).toString('latin1')).toBe('%PDF-')
  expect(pdfBytes.toString('latin1')).toContain('Mercearia Que Sai')
  expect(pdfBytes.toString('latin1')).toContain(buyer.email)

  // PRIV-02: senha errada não exclui; a certa exclui e encerra a sessão.
  await page.getByRole('button', { name: 'Excluir minha conta' }).click()
  await page.getByLabel('Confirme com sua senha').fill('senha-errada-000')
  await page.getByRole('button', { name: 'Excluir definitivamente' }).click()
  await expect(page.getByText('Senha incorreta.')).toBeVisible()

  await page.getByLabel('Confirme com sua senha').fill(PASSWORD)
  await page.getByRole('button', { name: 'Excluir definitivamente' }).click()
  await expect(page).toHaveURL(/\/entrar\?conta-excluida$/)
  await expect(page.getByText('Sua conta foi excluída e seus dados pessoais foram apagados.')).toBeVisible()

  // A conta não entra mais.
  await page.getByLabel('E-mail').fill(buyer.email)
  await page.getByLabel('Senha').fill(PASSWORD)
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page.getByText('E-mail ou senha inválidos.')).toBeVisible()
})

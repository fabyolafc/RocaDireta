import { expect, test } from '@playwright/test'

import { createBuyer, createProducer, createProduct, login } from './support'

// Critérios em specs/assistente.md
// No e2e o modelo é um LLM roteirizado (apps/api/test/e2eServer.ts): o teste
// verifica a interface, o loop, a ferramenta real e a validação da resposta.
// O comportamento do modelo real é coberto pelos evals (apps/api/evals).

test('IA-01 e IA-04: assistente responde com itens reais do catálogo e links para abrir', async ({ page, request }) => {
  const producer = await createProducer(request, 'Sítio Assistido')
  const name = `Rúcula ${Date.now()}`
  await createProduct(request, producer.token, name)
  const buyer = await createBuyer(request)
  await login(page, buyer.email)

  // O assistente abre pelo botão flutuante no canto da tela.
  await page.getByRole('link', { name: 'Assistente de IA', exact: true }).click()
  await page.getByLabel('Sua pergunta').fill('O que tem à venda perto de mim?')
  await page.getByRole('button', { name: 'Perguntar' }).click()

  await expect(page.getByText(/Encontrei \d produto\(s\) à venda\./)).toBeVisible()
  await expect(page.getByText(/O assistente buscou produtos\./)).toBeVisible()
  const link = page.getByRole('link', { name: `Produto: ${name}` })
  await expect(link).toBeVisible()
  await link.click()
  await expect(page).toHaveURL(/\/produtos\/[0-9a-f-]{36}$/)
  await expect(page.getByRole('heading', { name })).toBeVisible()
})

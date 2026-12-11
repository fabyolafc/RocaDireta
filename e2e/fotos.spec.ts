import { expect, test } from '@playwright/test'

import { API, createBuyer, createProducer, createProduct, login, PHOTO_SECRET, photoPng } from './support'

// Critérios em specs/fotos.md

test('FOTO-01 a FOTO-03: produtor envia fotos; a capa aparece no catálogo e a página mostra a galeria', async ({
  page,
  request,
  browser,
}) => {
  const producer = await createProducer(request, 'Sítio Foto')
  const name = `Berinjela ${Date.now()}`
  const productId = await createProduct(request, producer.token, name)
  await login(page, producer.email)

  // FOTO-01: duas fotos de uma vez pela tela de edição.
  await page.goto(`/meus-produtos/${productId}/editar`)
  await page.getByLabel('Adicionar foto').setInputFiles([
    { name: 'foto1.png', mimeType: 'image/png', buffer: photoPng() },
    { name: 'foto2.png', mimeType: 'image/png', buffer: photoPng() },
  ])
  await expect(page.getByRole('button', { name: /Remover foto/ })).toHaveCount(2)
  await expect(page.getByText('Capa', { exact: true })).toBeVisible()

  // FOTO-02: visitante vê a capa no catálogo e a galeria na página do produto.
  const visitor = await browser.newPage()
  await visitor.goto('/produtos')
  await visitor.getByLabel('Buscar produto').fill(name)
  await visitor.getByRole('button', { name: 'Buscar' }).click()
  const cover = visitor.getByRole('img', { name: `Foto de ${name}` })
  await expect(cover).toBeVisible()
  await expect.poll(() => cover.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0)

  await visitor.getByText(name).click()
  await expect(visitor.getByRole('button', { name: /Ver foto \d de 2/ })).toHaveCount(2)
  await visitor.getByRole('button', { name: 'Ver foto 2 de 2' }).click()
  await expect(visitor.getByRole('button', { name: 'Ver foto 2 de 2' })).toHaveAttribute('aria-current', 'true')

  // FOTO-03: o arquivo servido não traz o metadado de localização.
  const src = await cover.first().getAttribute('src')
  expect(src).toBeTruthy()
  const file = await request.get(src ?? '')
  expect(file.headers()['content-type']).toMatch(/^image\/(jpeg|png|webp)$/)
  expect((await file.body()).toString('latin1')).not.toContain(PHOTO_SECRET)
  await visitor.close()
})

test('FOTO-04: produtor remove uma foto', async ({ page, request }) => {
  const producer = await createProducer(request, 'Sítio Remove')
  const productId = await createProduct(request, producer.token, `Pepino ${Date.now()}`)
  await login(page, producer.email)
  await page.goto(`/meus-produtos/${productId}/editar`)
  await page.getByLabel('Adicionar foto').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: photoPng() })
  await expect(page.getByRole('button', { name: 'Remover foto 1' })).toBeVisible()

  page.once('dialog', (dialog) => void dialog.accept())
  await page.getByRole('button', { name: 'Remover foto 1' }).click()

  await expect(page.getByRole('button', { name: /Remover foto/ })).toHaveCount(0)
  const res = await request.get(`${API}/products/${productId}`)
  expect((await res.json()).product.images).toEqual([])
})

test('FOTO-05: arquivo que não é foto é recusado com mensagem clara', async ({ page, request }) => {
  const producer = await createProducer(request, 'Sítio Arquivo')
  const productId = await createProduct(request, producer.token, `Quiabo ${Date.now()}`)
  await login(page, producer.email)
  await page.goto(`/meus-produtos/${productId}/editar`)

  await page.getByLabel('Adicionar foto').setInputFiles({
    name: 'nota.jpg',
    mimeType: 'image/jpeg',
    buffer: Buffer.from('isto não é uma foto'),
  })

  await expect(page.getByText('Não foi possível abrir esta foto. Tente outra.')).toBeVisible()
  await expect(page.getByRole('button', { name: /Remover foto/ })).toHaveCount(0)
})

test('FOTO-06: só o dono envia fotos do produto', async ({ request }) => {
  const owner = await createProducer(request, 'Sítio Dono')
  const productId = await createProduct(request, owner.token, `Jiló ${Date.now()}`)
  const intruder = await createProducer(request, 'Sítio Intruso')
  const buyer = await createBuyer(request, 'Mercado Curioso')
  const send = (token: string) =>
    request.post(`${API}/products/${productId}/images`, {
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'image/png' },
      data: photoPng(),
    })

  expect((await send(intruder.token)).status()).toBe(404)
  expect((await send(buyer.token)).status()).toBe(403)
})

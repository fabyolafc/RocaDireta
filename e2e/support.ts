import { crc32, deflateSync } from 'node:zlib'
import { expect, type APIRequestContext, type Page } from '@playwright/test'

/** API de e2e (apps/api/test/e2eServer.ts): repositórios em memória. */
export const API = 'http://localhost:3334'
export const PASSWORD = 'senha-e2e-123'

let counter = 0
/** E-mail único por execução: os testes não dependem uns dos outros. */
export const uniqueEmail = (prefix: string) => `${prefix}-${Date.now()}-${++counter}@e2e.test`

/** Data AAAA-MM-DD daqui a N dias. */
export function daysFromNow(days: number): string {
  const date = new Date(Date.now() + days * 86_400_000)
  return date.toISOString().slice(0, 10)
}

interface Account {
  email: string
  token: string
  name: string
}

async function post<T>(request: APIRequestContext, path: string, data: object, token?: string): Promise<T> {
  const res = await request.post(`${API}${path}`, {
    data,
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  })
  expect(res.status(), `${path}: ${await res.text()}`).toBeLessThan(300)
  return (await res.json()) as T
}

/** Preparação rápida pela API; o fluxo sob teste é sempre feito pela interface. */
export async function createBuyer(request: APIRequestContext, name = 'Restaurante E2E'): Promise<Account> {
  const email = uniqueEmail('comprador')
  const { token } = await post<{ token: string }>(request, '/auth/register', {
    name,
    email,
    password: PASSWORD,
    phone: '(31) 98888-0000',
    city: 'Belo Horizonte',
    state: 'MG',
    role: 'BUYER',
    acceptTerms: true,
  })
  return { email, token, name }
}

export async function createProducer(request: APIRequestContext, farmName = 'Sítio E2E'): Promise<Account> {
  const email = uniqueEmail('produtor')
  const name = `Produtor de ${farmName}`
  const { token } = await post<{ token: string }>(request, '/auth/register', {
    name,
    email,
    password: PASSWORD,
    phone: '(31) 97777-0000',
    city: 'Betim',
    state: 'MG',
    role: 'PRODUCER',
    producerProfile: { farmName },
    acceptTerms: true,
  })
  return { email, token, name }
}

export async function vegetablesCategoryId(request: APIRequestContext): Promise<string> {
  const res = await request.get(`${API}/categories`)
  const { items } = (await res.json()) as { items: { id: string; slug: string }[] }
  const category = items.find((c) => c.slug === 'hortalicas')
  if (!category) throw new Error('categoria hortaliças ausente no servidor de e2e')
  return category.id
}

export async function createProduct(request: APIRequestContext, token: string, name: string): Promise<string> {
  const { product } = await post<{ product: { id: string } }>(
    request,
    '/products',
    {
      name,
      categoryId: await vegetablesCategoryId(request),
      quantity: '50',
      unit: 'KG',
      price: '6.50',
      deliveryAvailable: true,
      pickupAvailable: true,
    },
    token,
  )
  return product.id
}

export async function createDemand(request: APIRequestContext, token: string, productName: string): Promise<string> {
  const { demand } = await post<{ demand: { id: string } }>(
    request,
    '/demands',
    {
      productName,
      quantity: '40',
      unit: 'KG',
      maxPrice: '7.00',
      neededUntil: daysFromNow(10),
      frequency: 'WEEKLY',
      deliveryCity: 'Belo Horizonte',
      deliveryState: 'MG',
    },
    token,
  )
  return demand.id
}

export async function createOffer(
  request: APIRequestContext,
  token: string,
  demandId: string,
  price: string,
): Promise<string> {
  const { interest } = await post<{ interest: { id: string } }>(
    request,
    `/demands/${demandId}/interests`,
    { quantityOffered: '40', priceOffered: price },
    token,
  )
  return interest.id
}

export async function acceptOffer(request: APIRequestContext, buyerToken: string, interestId: string) {
  const res = await request.patch(`${API}/interests/${interestId}`, {
    data: { status: 'ACCEPTED' },
    headers: { Authorization: `Bearer ${buyerToken}` },
  })
  expect(res.status(), await res.text()).toBe(200)
}

export async function login(page: Page, email: string) {
  await page.goto('/entrar')
  await page.getByLabel('E-mail').fill(email)
  await page.getByLabel('Senha').fill(PASSWORD)
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(accountMenuButton(page)).toBeVisible()
}

/** Botão da navbar com a foto e o nome do perfil (abre "Acessar conta" e "Sair"). */
export const accountMenuButton = (page: Page) => page.getByRole('button', { name: /menu da conta$/ })

/** Responde à janela de confirmação do site (contexts/ConfirmProvider). */
export async function answerConfirm(page: Page, button: string) {
  const dialog = page.getByRole('alertdialog')
  await dialog.getByRole('button', { name: button, exact: true }).click()
  await expect(dialog).toHaveCount(0)
}

export async function logout(page: Page) {
  await accountMenuButton(page).click()
  await page.getByRole('button', { name: 'Sair' }).click()
  await expect(accountMenuButton(page)).toHaveCount(0)
}

function pngChunk(type: string, data: Buffer) {
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length)
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, 'latin1'), data])))
  return Buffer.concat([length, Buffer.from(type, 'latin1'), data, crc])
}

/** Metadado que simula a localização gravada pela câmera do celular. */
export const PHOTO_SECRET = 'GPS -23.5505,-46.6333'

/** PNG verde de 8x6 pixels, decodificável pelo navegador, com metadado de texto. */
export function photoPng(): Buffer {
  const width = 8
  const height = 6
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0)
  header.writeUInt32BE(height, 4)
  header[8] = 8
  header[9] = 2
  const row = [0, ...Array.from({ length: width }, () => [0x2e, 0x7d, 0x32]).flat()]
  const pixels = deflateSync(Buffer.from(Array.from({ length: height }, () => row).flat()))
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', header),
    pngChunk('tEXt', Buffer.from(`Comment\0${PHOTO_SECRET}`, 'latin1')),
    pngChunk('IDAT', pixels),
    pngChunk('IEND', Buffer.alloc(0)),
  ])
}

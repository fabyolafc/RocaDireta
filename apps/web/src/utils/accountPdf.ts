import { jsPDF } from 'jspdf'

import type { AccountExport } from '../types/account'
import { ROLE_LABELS } from '../types/auth'
import { INTEREST_STATUS_LABELS, type DemandStatus } from '../types/demand'
import { DELIVERY_LABELS, ORDER_STATUS_LABELS } from '../types/order'
import type { ProductStatus } from '../types/product'
import { formatDate, formatPrice, formatPricePerUnit, formatQuantity } from './format'

/**
 * Gera, no navegador, um PDF legível dos dados da conta (para quem não lê
 * JSON). Letra grande, rótulos em português e as cores do RoçaDireta.
 */

const BRAND: [number, number, number] = [168, 66, 29] // brand-800
const INK: [number, number, number] = [42, 29, 20] // ink
const MUTED: [number, number, number] = [110, 100, 92]
const LINE: [number, number, number] = [231, 224, 216]

const PAGE_W = 210
const PAGE_H = 297
const MARGIN = 18
const CONTENT_W = PAGE_W - MARGIN * 2
const BOTTOM = PAGE_H - 22

const PRODUCT_STATUS: Record<ProductStatus, string> = { ACTIVE: 'Anunciado', INACTIVE: 'Pausado' }
const DEMAND_STATUS: Record<DemandStatus, string> = {
  OPEN: 'Recebendo ofertas',
  CLOSED: 'Encerrada',
  CANCELLED: 'Cancelada',
}

const dateTime = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'long',
  timeStyle: 'short',
  timeZone: 'America/Sao_Paulo',
})
const longDate = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long', timeZone: 'America/Sao_Paulo' })
const shortDate = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeZone: 'America/Sao_Paulo' })

const stars = (rating: number) => `${rating} de 5 estrelas`

/** Quebra o texto na largura dada (a tipagem do jsPDF devolve any). */
function wrap(doc: jsPDF, text: string, width: number): string[] {
  const lines: unknown = doc.splitTextToSize(text, width)
  return Array.isArray(lines) ? lines.map(String) : [String(lines)]
}

function reviewRows(r: { comment: string | null; createdAt: string }): [string, string][] {
  const rows: [string, string][] = [['Data', shortDate.format(new Date(r.createdAt))]]
  if (r.comment) rows.push(['Comentário', r.comment])
  return rows
}

/** Imagens que o jsPDF desenha: um PNG/JPEG em data URL e o tamanho original. */
export interface PdfImage {
  dataUrl: string
  format: 'PNG' | 'JPEG'
}

export interface AccountPdfInput {
  data: AccountExport
  logo: PdfImage | null
  photo: PdfImage | null
}

export function buildAccountPdf({ data, logo, photo }: AccountPdfInput): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  let y = 0

  const setColor = (rgb: [number, number, number]) => doc.setTextColor(rgb[0], rgb[1], rgb[2])

  function header() {
    doc.setFillColor(BRAND[0], BRAND[1], BRAND[2])
    doc.rect(0, 0, PAGE_W, 28, 'F')
    if (logo) doc.addImage(logo.dataUrl, logo.format, MARGIN, 6, 16, 16)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(20)
    doc.setTextColor(255, 255, 255)
    doc.text('RoçaDireta', MARGIN + (logo ? 20 : 0), 15.5)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(10.5)
    doc.text('Do produtor para quem compra.', MARGIN + (logo ? 20 : 0), 21.5)
    y = 40
  }

  function ensure(space: number) {
    if (y + space <= BOTTOM) return
    doc.addPage()
    header()
  }

  function section(title: string) {
    ensure(20)
    y += 4
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(15)
    setColor(BRAND)
    doc.text(title, MARGIN, y)
    y += 2.5
    doc.setDrawColor(BRAND[0], BRAND[1], BRAND[2])
    doc.setLineWidth(0.6)
    doc.line(MARGIN, y, MARGIN + CONTENT_W, y)
    y += 7
  }

  function paragraph(text: string, options: { size?: number; color?: [number, number, number]; bold?: boolean } = {}) {
    const size = options.size ?? 12
    doc.setFont('helvetica', options.bold ? 'bold' : 'normal')
    doc.setFontSize(size)
    setColor(options.color ?? INK)
    const lineH = size * 0.5
    for (const line of wrap(doc, text, CONTENT_W)) {
      ensure(lineH)
      doc.text(line, MARGIN, y)
      y += lineH
    }
    y += 1.5
  }

  /** Linha "Rótulo: valor", com o valor quebrando abaixo se for longo. */
  function row(label: string, value: string, x = MARGIN, width = CONTENT_W) {
    const labelW = 48
    doc.setFontSize(12)
    const lines = wrap(doc, value, width - labelW)
    ensure(lines.length * 6 + 1)
    doc.setFont('helvetica', 'normal')
    setColor(MUTED)
    doc.text(label, x, y)
    doc.setFont('helvetica', 'bold')
    setColor(INK)
    lines.forEach((line, i) => doc.text(line, x + labelW, y + i * 6))
    y += lines.length * 6 + 1.5
  }

  function item(title: string, rows: [string, string][]) {
    ensure(16)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(13)
    setColor(INK)
    for (const line of wrap(doc, title, CONTENT_W)) {
      ensure(7)
      doc.text(line, MARGIN, y)
      y += 6.5
    }
    for (const [label, value] of rows) row(label, value, MARGIN + 4, CONTENT_W - 4)
    ensure(4)
    doc.setDrawColor(LINE[0], LINE[1], LINE[2])
    doc.setLineWidth(0.3)
    doc.line(MARGIN, y, MARGIN + CONTENT_W, y)
    y += 6
  }

  function empty(text: string) {
    paragraph(text, { color: MUTED })
  }

  // ---- Capa: título, foto e dados principais -------------------------------
  header()
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(24)
  setColor(INK)
  doc.text('Meus dados', MARGIN, y + 4)
  y += 11
  paragraph(`Documento gerado em ${dateTime.format(new Date(data.exportedAt))}.`, { size: 11, color: MUTED })
  y += 2

  const { account, producerProfile } = data
  const photoSize = 34
  const textX = photo ? MARGIN + photoSize + 8 : MARGIN
  const top = y
  if (photo) {
    doc.addImage(photo.dataUrl, photo.format, MARGIN, top, photoSize, photoSize)
    doc.setDrawColor(BRAND[0], BRAND[1], BRAND[2])
    doc.setLineWidth(0.8)
    doc.rect(MARGIN, top, photoSize, photoSize, 'S')
  }
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(18)
  setColor(INK)
  const nameLines = wrap(doc, account.name, PAGE_W - MARGIN - textX)
  nameLines.forEach((line, i) => doc.text(line, textX, top + 8 + i * 8))
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(12.5)
  setColor(MUTED)
  const afterName = top + 8 + nameLines.length * 8
  doc.text(ROLE_LABELS[account.role] ?? account.role, textX, afterName)
  if (producerProfile) doc.text(producerProfile.farmName, textX, afterName + 7)
  y = Math.max(top + (photo ? photoSize : 0), afterName + (producerProfile ? 7 : 0)) + 10

  section('Dados da conta')
  row('Nome', account.name)
  row('E-mail', account.email)
  row('Telefone', account.phone ?? 'Não informado')
  row('Cidade', `${account.city} – ${account.state}`)
  row('Tipo de conta', ROLE_LABELS[account.role] ?? account.role)
  row('Membro desde', longDate.format(new Date(account.createdAt)))
  row(
    'Termos aceitos',
    account.termsAcceptedAt
      ? `Em ${longDate.format(new Date(account.termsAcceptedAt))} (versão ${account.termsVersion ?? '-'})`
      : 'Sem registro (conta criada antes do aceite no cadastro)',
  )

  if (producerProfile) {
    section('Propriedade')
    row('Nome', producerProfile.farmName)
    if (producerProfile.productionType) row('Tipo de produção', producerProfile.productionType)
    if (producerProfile.slogan) row('Slogan', producerProfile.slogan)
    if (producerProfile.description) row('Apresentação', producerProfile.description)
  }

  if (account.role === 'PRODUCER') {
    section(`Meus anúncios (${data.products.length})`)
    if (data.products.length === 0) empty('Nenhum anúncio.')
    for (const p of data.products) {
      const rows: [string, string][] = [
        ['Categoria', p.category],
        ['Preço', formatPricePerUnit(p.price, p.unit)],
        ['Quantidade', formatQuantity(p.quantity, p.unit)],
        ['Situação', PRODUCT_STATUS[p.status] ?? p.status],
        ['Fotos', String(p.photos)],
      ]
      if (p.inspectionDeclared) {
        rows.push(['Inspeção', p.inspectionRegistry ? `Declarada (registro ${p.inspectionRegistry})` : 'Declarada'])
      }
      if (p.description) rows.push(['Descrição', p.description])
      item(p.name, rows)
    }

    section(`Minhas ofertas (${data.offers.length})`)
    if (data.offers.length === 0) empty('Nenhuma oferta enviada.')
    for (const o of data.offers) {
      const rows: [string, string][] = [
        ['Quantidade', o.quantityOffered],
        ['Preço', formatPrice(o.priceOffered)],
        ['Situação', INTEREST_STATUS_LABELS[o.status] ?? o.status],
      ]
      if (o.message) rows.push(['Mensagem', o.message])
      item(`Oferta de ${shortDate.format(new Date(o.createdAt))}`, rows)
    }
  } else {
    section(`Minhas demandas (${data.demands.length})`)
    if (data.demands.length === 0) empty('Nenhuma demanda publicada.')
    for (const d of data.demands) {
      const rows: [string, string][] = [
        ['Quantidade', formatQuantity(d.quantity, d.unit)],
        ['Preço máximo', d.maxPrice ? formatPrice(d.maxPrice) : 'Não informado'],
        ['Precisa até', formatDate(d.neededUntil)],
        ['Entrega em', `${d.deliveryCity} – ${d.deliveryState}`],
        ['Situação', DEMAND_STATUS[d.status] ?? d.status],
      ]
      item(d.productName, rows)
    }
  }

  section(`Meus pedidos (${data.orders.length})`)
  if (data.orders.length === 0) empty('Nenhum pedido.')
  for (const o of data.orders) {
    const rows: [string, string][] = [
      [o.myRole === 'BUYER' ? 'Comprei de' : 'Vendi para', o.otherPartyFirstName],
      ['Data', shortDate.format(new Date(o.createdAt))],
      ['Quantidade', formatQuantity(o.quantity, o.unit)],
      ['Preço', formatPricePerUnit(o.unitPrice, o.unit)],
      ['Total', formatPrice(o.totalPrice)],
      ['Entrega', DELIVERY_LABELS[o.deliveryMethod] ?? o.deliveryMethod],
      ['Situação', ORDER_STATUS_LABELS[o.status] ?? o.status],
    ]
    if (o.notes) rows.push(['Observações', o.notes])
    item(o.productName, rows)
  }

  section(`Avaliações que recebi (${data.reviewsReceived.length})`)
  if (data.reviewsReceived.length === 0) empty('Nenhuma avaliação recebida.')
  for (const r of data.reviewsReceived) {
    item(stars(r.rating), reviewRows(r))
  }

  section(`Avaliações que fiz (${data.reviewsGiven.length})`)
  if (data.reviewsGiven.length === 0) empty('Nenhuma avaliação feita.')
  for (const r of data.reviewsGiven) {
    item(stars(r.rating), reviewRows(r))
  }

  if (account.role === 'BUYER') {
    section(`Produtores favoritos (${data.favoriteProducers.length})`)
    if (data.favoriteProducers.length === 0) empty('Nenhum produtor favorito.')
    for (const f of data.favoriteProducers) paragraph(`• ${f.farmName ?? f.firstName} (${f.firstName})`)
  }

  section(`Mensagens que enviei (${data.messagesSent.length})`)
  if (data.messagesSent.length === 0) empty('Nenhuma mensagem enviada.')
  for (const m of data.messagesSent) {
    paragraph(`${dateTime.format(new Date(m.createdAt))} · ${m.orderId ? 'Chat do pedido' : 'Conversa sobre produto'}`, {
      size: 10.5,
      color: MUTED,
    })
    paragraph(m.content)
    y += 1
  }

  // ---- Rodapé em todas as páginas ------------------------------------------
  const pages = doc.getNumberOfPages()
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i)
    doc.setDrawColor(LINE[0], LINE[1], LINE[2])
    doc.setLineWidth(0.3)
    doc.line(MARGIN, PAGE_H - 15, PAGE_W - MARGIN, PAGE_H - 15)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9.5)
    setColor(MUTED)
    doc.text('Cópia dos seus dados pessoais no RoçaDireta, gerada a seu pedido (LGPD).', MARGIN, PAGE_H - 9)
    doc.text(`Página ${i} de ${pages}`, PAGE_W - MARGIN, PAGE_H - 9, { align: 'right' })
  }

  return doc
}

/** Desenha uma imagem (qualquer formato que o navegador abra) como JPEG/PNG para o PDF. */
async function rasterize(blob: Blob, size: number, format: 'PNG' | 'JPEG'): Promise<PdfImage> {
  const url = URL.createObjectURL(blob)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('canvas indisponível')
    if (format === 'JPEG') {
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, size, size)
    }
    // Recorte quadrado central (foto de perfil retangular não fica achatada).
    const side = Math.min(img.naturalWidth || size, img.naturalHeight || size)
    const sx = ((img.naturalWidth || size) - side) / 2
    const sy = ((img.naturalHeight || size) - side) / 2
    ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size)
    return { dataUrl: canvas.toDataURL(format === 'PNG' ? 'image/png' : 'image/jpeg', 0.9), format }
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** Baixa um recurso e o converte; se falhar, o PDF sai sem a imagem. */
async function loadImage(url: string, size: number, format: 'PNG' | 'JPEG'): Promise<PdfImage | null> {
  try {
    const res = await fetch(url)
    if (!res.ok) return null
    return await rasterize(await res.blob(), size, format)
  } catch {
    return null
  }
}

export async function downloadAccountPdf(data: AccountExport, photoUrl: string | null): Promise<void> {
  const [logo, photo] = await Promise.all([
    loadImage('/favicon.svg', 256, 'PNG'),
    photoUrl ? loadImage(photoUrl, 480, 'JPEG') : Promise.resolve(null),
  ])
  buildAccountPdf({ data, logo, photo }).save('meus-dados-rocadireta.pdf')
}

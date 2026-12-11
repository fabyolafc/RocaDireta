// Fotos de produto: tipo real pelo conteúdo (não pela extensão nem pelo
// Content-Type declarado) e remoção de metadados. Fotos de celular costumam
// trazer EXIF com coordenadas GPS de onde foram tiradas, e o CLAUDE.md proíbe
// expor localização exata. Funções puras, sem dependências.

export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const
export type ImageType = (typeof IMAGE_TYPES)[number]

/** Bytes de imagem guardados (sempre em um ArrayBuffer próprio). */
export type ImageBytes = Uint8Array<ArrayBuffer>

/** Imagem pronta para guardar: tipo conferido pelo conteúdo e sem metadados. */
export interface StoredImage {
  mimeType: ImageType
  data: ImageBytes
}

export function isImageType(value: string): value is ImageType {
  return (IMAGE_TYPES as readonly string[]).includes(value)
}

export const MAX_IMAGE_BYTES = 2 * 1024 * 1024
export const MAX_IMAGES_PER_PRODUCT = 5

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]

const ascii = (buf: Uint8Array, start: number, length: number) =>
  String.fromCharCode(...buf.subarray(start, start + length))

/** Tipo pela assinatura dos primeiros bytes; null se não for JPEG, PNG nem WebP. */
export function detectImageType(buf: Uint8Array): ImageType | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg'
  if (buf.length >= 8 && PNG_SIGNATURE.every((b, i) => buf[i] === b)) return 'image/png'
  if (buf.length >= 12 && ascii(buf, 0, 4) === 'RIFF' && ascii(buf, 8, 4) === 'WEBP') return 'image/webp'
  return null
}

export class InvalidImageError extends Error {
  constructor() {
    super('Imagem inválida ou corrompida.')
    this.name = 'InvalidImageError'
  }
}

function concat(parts: Uint8Array[]): ImageBytes {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  let offset = 0
  for (const p of parts) {
    out.set(p, offset)
    offset += p.length
  }
  return out
}

// JPEG: segmentos APP1 (EXIF/XMP), APP13 (IPTC) e COM (comentário) saem.
// Mantém JFIF (APP0), perfil de cor (APP2) e Adobe (APP14).
const JPEG_DROP = new Set([0xe1, 0xed, 0xfe])

function stripJpeg(buf: Uint8Array): ImageBytes {
  const parts: Uint8Array[] = [buf.subarray(0, 2)]
  let i = 2
  while (i + 4 <= buf.length) {
    if (buf[i] !== 0xff) throw new InvalidImageError()
    const marker = buf[i + 1] ?? 0
    // Marcadores sem tamanho (preenchimento e RSTn) não aparecem antes do SOS.
    if (marker === 0xff) {
      i += 1
      continue
    }
    const length = ((buf[i + 2] ?? 0) << 8) | (buf[i + 3] ?? 0)
    if (length < 2 || i + 2 + length > buf.length) throw new InvalidImageError()
    // Início dos dados comprimidos: o resto do arquivo vai como está.
    if (marker === 0xda) {
      parts.push(buf.subarray(i))
      return concat(parts)
    }
    if (!JPEG_DROP.has(marker)) parts.push(buf.subarray(i, i + 2 + length))
    i += 2 + length
  }
  throw new InvalidImageError()
}

// PNG: blocos de texto, data e EXIF saem.
const PNG_DROP = new Set(['eXIf', 'tEXt', 'zTXt', 'iTXt', 'tIME'])

function stripPng(buf: Uint8Array): ImageBytes {
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength)
  const parts: Uint8Array[] = [buf.subarray(0, 8)]
  let i = 8
  while (i + 12 <= buf.length) {
    const length = view.getUint32(i)
    const type = ascii(buf, i + 4, 4)
    const end = i + 12 + length
    if (end > buf.length) throw new InvalidImageError()
    if (!PNG_DROP.has(type)) parts.push(buf.subarray(i, end))
    i = end
    if (type === 'IEND') return concat(parts)
  }
  throw new InvalidImageError()
}

// WebP: blocos EXIF e XMP saem, e as flags correspondentes do VP8X são zeradas.
const WEBP_DROP = new Set(['EXIF', 'XMP '])
const VP8X_EXIF_FLAG = 0x08
const VP8X_XMP_FLAG = 0x04

function stripWebp(buf: Uint8Array): ImageBytes {
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength)
  const riffEnd = 8 + view.getUint32(4, true)
  if (riffEnd > buf.length || riffEnd < 12) throw new InvalidImageError()
  const parts: Uint8Array[] = []
  let i = 12
  while (i + 8 <= riffEnd) {
    const type = ascii(buf, i, 4)
    const size = view.getUint32(i + 4, true)
    const end = i + 8 + size + (size % 2)
    if (end > riffEnd) throw new InvalidImageError()
    if (!WEBP_DROP.has(type)) {
      // Cópia explícita: em Buffer do Node, slice() não copia e alteraria o original.
      const chunk = new Uint8Array(buf.subarray(i, end))
      if (type === 'VP8X' && chunk.length > 8) chunk[8] = (chunk[8] ?? 0) & ~(VP8X_EXIF_FLAG | VP8X_XMP_FLAG)
      parts.push(chunk)
    }
    i = end
  }
  if (parts.length === 0) throw new InvalidImageError()
  const body = concat(parts)
  const header = new Uint8Array(12)
  header.set(buf.subarray(0, 12))
  new DataView(header.buffer).setUint32(4, body.length + 4, true)
  return concat([header, body])
}

/**
 * Devolve uma cópia sem metadados. Lança InvalidImageError se a estrutura do
 * arquivo não fizer sentido para o tipo detectado.
 */
export function stripImageMetadata(buf: Uint8Array, type: ImageType): ImageBytes {
  if (type === 'image/jpeg') return stripJpeg(buf)
  if (type === 'image/png') return stripPng(buf)
  return stripWebp(buf)
}

import { MAX_IMAGE_BYTES } from '../types/product'

const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp']
const MAX_SIDE = 1600

export const ACCEPTED_IMAGE_TYPES = ACCEPTED.join(',')

export class ImagePrepareError extends Error {}

function toBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality))
}

/**
 * Prepara a foto no próprio aparelho antes do envio: corrige a rotação,
 * reduz para no máximo 1600 px e regrava em JPEG. Isso deixa fotos de
 * celular (3–8 MB) abaixo de 2 MB, economiza dados e descarta os metadados
 * (como a localização GPS). O servidor confere tudo de novo.
 */
export async function prepareImage(file: File): Promise<Blob> {
  if (!ACCEPTED.includes(file.type)) {
    throw new ImagePrepareError('Use uma foto em JPEG, PNG ou WebP.')
  }

  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    throw new ImagePrepareError('Não foi possível abrir esta foto. Tente outra.')
  }

  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  const context = canvas.getContext('2d')
  if (!context) throw new ImagePrepareError('Seu navegador não conseguiu preparar a foto.')
  // Fundo branco: JPEG não tem transparência.
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()

  for (const quality of [0.85, 0.7, 0.55]) {
    const blob = await toBlob(canvas, quality)
    if (blob && blob.size <= MAX_IMAGE_BYTES) return blob
  }
  throw new ImagePrepareError('A foto ficou grande demais mesmo depois de reduzida. Tente outra.')
}

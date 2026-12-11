import { detectImageType, InvalidImageError, stripImageMetadata, type StoredImage } from '../domain/imageFiles.js'
import { AppError } from '../utils/errors.js'

function invalidImage(message: string): AppError {
  return new AppError(400, 'VALIDATION_ERROR', message, [{ path: 'image', message }])
}

/**
 * Confere o tipo real pelo conteúdo e tira os metadados (EXIF com GPS, por
 * exemplo). Lança 400 se não for JPEG, PNG ou WebP válido.
 */
export function prepareImage(file: Uint8Array): StoredImage {
  const mimeType = detectImageType(file)
  if (!mimeType) throw invalidImage('Envie uma foto em JPEG, PNG ou WebP.')
  try {
    return { mimeType, data: stripImageMetadata(file, mimeType) }
  } catch (err) {
    if (err instanceof InvalidImageError) throw invalidImage(err.message)
    throw err
  }
}

import { productService } from '../services/productService'
import type { ProductImageRef } from '../types/product'

/**
 * Foto do produto ou, sem foto, um quadro neutro com a inicial do nome.
 * O tamanho vem do contêiner (use aspect-* na className).
 */
export function ProductPhoto({
  image,
  name,
  className = '',
  eager = false,
}: {
  image: ProductImageRef | undefined
  name: string
  className?: string
  eager?: boolean
}) {
  if (!image) {
    return (
      <div
        aria-hidden="true"
        className={`flex items-center justify-center bg-gradient-to-br from-green-50 to-amber-50 text-4xl font-bold text-green-800/40 ${className}`}
      >
        {name.trim().charAt(0).toUpperCase() || '?'}
      </div>
    )
  }
  return (
    <img
      src={productService.imageUrl(image.id)}
      alt={`Foto de ${name}`}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      className={`bg-stone-100 object-cover ${className}`}
    />
  )
}

import { useState } from 'react'

import type { Product } from '../types/product'
import { ProductPhoto } from './ProductPhoto'

/** Foto grande com miniaturas para trocar (sem depender de hover). */
export function ProductGallery({ product }: { product: Product }) {
  const [selected, setSelected] = useState(0)
  const images = product.images
  const current = images[Math.min(selected, images.length - 1)]

  return (
    <div className="flex flex-col gap-2">
      <ProductPhoto
        image={current}
        name={product.name}
        eager
        className="aspect-[4/3] w-full rounded-2xl"
      />
      {images.length > 1 && (
        <ul className="flex gap-2 overflow-x-auto" aria-label="Fotos do produto">
          {images.map((image, index) => (
            <li key={image.id} className="shrink-0">
              <button
                type="button"
                onClick={() => setSelected(index)}
                aria-label={`Ver foto ${index + 1} de ${images.length}`}
                aria-current={index === selected || undefined}
                className={`block overflow-hidden rounded-lg border-2 focus-visible:outline-2 focus-visible:outline-brand-800 ${
                  index === selected ? 'border-brand-800' : 'border-transparent'
                }`}
              >
                <ProductPhoto image={image} name={product.name} className="h-16 w-16" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

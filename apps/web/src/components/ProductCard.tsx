import { Link } from 'react-router'

import type { Product } from '../types/product'
import { formatPricePerUnit, formatQuantity } from '../utils/format'
import { ProductPhoto } from './ProductPhoto'

export function ProductCard({ product }: { product: Product }) {
  return (
    <li>
      <Link
        to={`/produtos/${product.id}`}
        className="group flex h-full flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:border-green-700/40 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-800"
      >
        <div className="relative overflow-hidden">
          <ProductPhoto
            image={product.images[0]}
            name={product.name}
            className="aspect-[4/3] w-full transition-transform duration-300 group-hover:scale-105"
          />
          <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-xs font-semibold text-green-900 shadow-sm backdrop-blur">
            {product.category.name}
          </span>
        </div>
        <div className="flex flex-1 flex-col gap-1.5 p-4">
          <span className="text-lg font-semibold leading-snug text-stone-900">{product.name}</span>
          <span className="text-xl font-extrabold text-green-900">
            {formatPricePerUnit(product.price, product.unit)}
          </span>
          <span className="text-sm text-stone-600">
            Disponível: {formatQuantity(product.quantity, product.unit)}
          </span>
          <span className="mt-auto flex items-center gap-1.5 pt-3 text-sm text-stone-600">
            <svg aria-hidden="true" viewBox="0 0 20 20" className="h-4 w-4 shrink-0 fill-green-700">
              <path d="M10 2a6 6 0 0 0-6 6c0 4.5 6 10 6 10s6-5.5 6-10a6 6 0 0 0-6-6zm0 8.2A2.2 2.2 0 1 1 10 5.8a2.2 2.2 0 0 1 0 4.4z" />
            </svg>
            {product.producer.farmName ?? 'Produtor'} · {product.producer.city}–{product.producer.state}
          </span>
          <span className="flex flex-wrap gap-1.5 text-xs font-medium">
            {product.pickupAvailable && (
              <span className="rounded-full bg-stone-100 px-2 py-0.5 text-stone-700">Retirada</span>
            )}
            {product.deliveryAvailable && (
              <span className="rounded-full bg-green-100 px-2 py-0.5 text-green-900">Entrega</span>
            )}
          </span>
        </div>
      </Link>
    </li>
  )
}

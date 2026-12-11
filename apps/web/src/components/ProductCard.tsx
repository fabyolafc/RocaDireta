import { Link } from 'react-router'

import type { Product } from '../types/product'
import { ProductPhoto } from './ProductPhoto'
import { formatPricePerUnit, formatQuantity } from '../utils/format'

export function ProductCard({ product }: { product: Product }) {
  return (
    <li>
      <Link
        to={`/produtos/${product.id}`}
        className="flex h-full flex-col gap-2 overflow-hidden rounded-xl border border-stone-200 bg-white p-4 pt-0 shadow-sm transition-colors hover:border-green-700 focus-visible:outline-2 focus-visible:outline-green-800"
      >
        <ProductPhoto image={product.images[0]} name={product.name} className="-mx-4 mb-1 aspect-[4/3]" />
        <span className="text-xs font-medium uppercase tracking-wide text-green-800">
          {product.category.name}
        </span>
        <span className="text-lg font-semibold text-stone-900">{product.name}</span>
        <span className="text-xl font-bold text-stone-900">
          {formatPricePerUnit(product.price, product.unit)}
        </span>
        <span className="text-sm text-stone-600">
          Disponível: {formatQuantity(product.quantity, product.unit)}
        </span>
        <span className="mt-auto pt-2 text-sm text-stone-600">
          {product.producer.farmName ?? 'Produtor'} · {product.producer.city}–{product.producer.state}
        </span>
        <span className="flex flex-wrap gap-1.5 text-xs">
          {product.pickupAvailable && (
            <span className="rounded-full bg-stone-100 px-2 py-0.5 text-stone-700">Retirada</span>
          )}
          {product.deliveryAvailable && (
            <span className="rounded-full bg-green-100 px-2 py-0.5 text-green-900">Entrega</span>
          )}
        </span>
      </Link>
    </li>
  )
}

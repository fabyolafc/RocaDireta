import { Link } from 'react-router'

import type { Product } from '../types/product'
import { formatPricePerUnit, formatQuantity } from '../utils/format'
import { ProductPhoto } from './ProductPhoto'
import { UserAvatar } from './UserAvatar'

export function ProductCard({ product }: { product: Product }) {
  return (
    <li>
      <Link
        to={`/produtos/${product.id}`}
        className="group flex h-full flex-col overflow-hidden rounded-3xl border border-stone-200/80 bg-white shadow-sm ring-green-700/0 transition duration-200 hover:-translate-y-1 hover:shadow-xl hover:shadow-green-900/10 hover:ring-2 hover:ring-green-700/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-800"
      >
        <div className="relative overflow-hidden">
          <ProductPhoto
            image={product.images[0]}
            name={product.name}
            className="aspect-[4/3] w-full transition-transform duration-500 group-hover:scale-105"
          />
          <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-xs font-semibold text-green-900 shadow-sm backdrop-blur">
            {product.category.name}
          </span>
          {product.deliveryAvailable && (
            <span className="absolute right-3 top-3 rounded-full bg-amber-400 px-2.5 py-1 text-xs font-bold text-amber-950 shadow-sm">
              Entrega
            </span>
          )}
        </div>
        <div className="flex flex-1 flex-col gap-1 p-4">
          <span className="text-lg font-semibold leading-snug text-stone-900">{product.name}</span>
          <span className="text-xl font-bold text-green-800">{formatPricePerUnit(product.price, product.unit)}</span>
          <span className="text-sm text-stone-500">Disponível: {formatQuantity(product.quantity, product.unit)}</span>
          <span className="mt-auto flex items-center gap-2.5 border-t border-stone-100 pt-3">
            <UserAvatar
              avatarId={product.producer.avatarId}
              name={product.producer.firstName}
              className="size-9 text-sm ring-2 ring-white shadow-sm"
            />
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-sm font-semibold text-stone-800">
                Vendido por {product.producer.firstName}
              </span>
              <span className="block truncate text-xs text-stone-500">
                {product.producer.farmName ? `${product.producer.farmName} · ` : ''}
                {product.producer.city}–{product.producer.state}
              </span>
            </span>
          </span>
          {product.pickupAvailable && <span className="text-xs font-medium text-stone-500">Aceita retirada no local</span>}
        </div>
      </Link>
    </li>
  )
}

import { Link } from 'react-router'

import type { Product } from '../types/product'
import { formatPricePerUnit, formatQuantity } from '../utils/format'
import { ProductPhoto } from './ProductPhoto'
import { UserAvatar } from './UserAvatar'

/**
 * Cartão de produto no estilo feira: sombra suave, foto em destaque e o preço
 * numa plaquinha mostarda sobre a foto.
 */
export function ProductCard({ product }: { product: Product }) {
  return (
    <li>
      <Link
        to={`/produtos/${product.id}`}
        className="group flex h-full flex-col overflow-hidden rounded-2xl border border-ink/10 bg-white shadow-feira transition duration-200 hover:-translate-y-0.5 hover:shadow-feira-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-800"
      >
        <div className="relative overflow-hidden">
          <ProductPhoto
            image={product.images[0]}
            name={product.name}
            className="aspect-[4/3] w-full transition-transform duration-500 group-hover:scale-105"
          />
          <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-xs font-bold uppercase tracking-wide text-ink shadow-feira-sm backdrop-blur">
            {product.category.name}
          </span>
          {product.deliveryAvailable && (
            <span className="absolute right-3 top-3 rounded-full bg-moss-800 px-2.5 py-1 text-xs font-bold text-white shadow-feira-sm">
              Entrega
            </span>
          )}
          <span className="absolute bottom-3 right-3 rounded-lg bg-amber-400 px-3 py-1 font-display text-lg leading-tight text-ink shadow-feira-sm">
            {formatPricePerUnit(product.price, product.unit)}
          </span>
        </div>
        <div className="flex flex-1 flex-col gap-1 p-4">
          <span className="text-lg font-bold leading-snug text-stone-900">{product.name}</span>
          <span className="text-sm text-stone-600">Disponível: {formatQuantity(product.quantity, product.unit)}</span>
          <span className="mt-auto flex items-center gap-2.5 border-t border-stone-200 pt-3">
            <UserAvatar
              avatarId={product.producer.avatarId}
              name={product.producer.firstName}
              className="size-9 text-sm ring-2 ring-white"
            />
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-sm font-semibold text-stone-800">
                Vendido por {product.producer.firstName}
              </span>
              <span className="block truncate text-xs text-stone-600">
                {product.producer.farmName ? `${product.producer.farmName} · ` : ''}
                {product.producer.city}–{product.producer.state}
              </span>
            </span>
          </span>
          {product.pickupAvailable && <span className="text-xs font-medium text-stone-600">Aceita retirada no local</span>}
        </div>
      </Link>
    </li>
  )
}

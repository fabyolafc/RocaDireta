import type { ReactNode } from 'react'
import { Link } from 'react-router'

import { useAsync } from '../hooks/useAsync'
import { productService } from '../services/productService'
import type { OrderDetail } from '../types/order'
import type { Product } from '../types/product'
import { buyAgainUrl } from '../utils/buyAgain'
import { formatPricePerUnit, formatQuantity } from '../utils/format'
import { Button } from './ui'

const linkClass =
  'inline-flex min-h-11 items-center justify-center rounded-xl bg-brand-800 px-5 py-2.5 font-bold text-white ' +
  'shadow-feira-sm hover:bg-brand-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-800'

/** "Comprar de novo" no pedido concluído (só para o comprador). */
export function BuyAgainCard({ order }: { order: OrderDetail }) {
  // Oferta sem produto do catálogo não tem o que repetir: leva ao produtor.
  return order.productId ? (
    <CatalogBuyAgain order={order} productId={order.productId} />
  ) : (
    <Unavailable order={order} text="Este pedido veio de uma oferta. Veja o que o produtor tem à venda agora." />
  )
}

function CatalogBuyAgain({ order, productId }: { order: OrderDetail; productId: string }) {
  const { state, reload } = useAsync(() => productService.get(productId), productId)

  if (state.status === 'loading') return <Shell text="Conferindo se o produto está à venda…" />
  if (state.status === 'error') {
    return state.error.status === 404 ? (
      <Unavailable order={order} text="Este produto não está mais à venda." />
    ) : (
      <Shell text="Não foi possível conferir se o produto está à venda.">
        <Button variant="secondary" onClick={reload}>
          Tentar de novo
        </Button>
      </Shell>
    )
  }

  const { product } = state.data
  if (product.status !== 'ACTIVE') return <Unavailable order={order} text="Este produto não está mais à venda." />
  if (Number(product.quantity) <= 0) return <Unavailable order={order} text="Este produto está esgotado no momento." />
  return (
    <Shell text={currentOffer(order, product)}>
      <Link to={buyAgainUrl(order, product)} className={linkClass}>
        Comprar de novo
      </Link>
    </Shell>
  )
}

/** Preço de hoje e o que mudou desde o pedido. */
function currentOffer(order: OrderDetail, product: Product): string {
  const price = `Preço de hoje: ${formatPricePerUnit(product.price, product.unit)}`
  const sameUnit = product.unit === order.unit
  const changed = !sameUnit || Number(product.price) !== Number(order.unitPrice)
  const before = changed ? ` (neste pedido foi ${formatPricePerUnit(order.unitPrice, order.unit)})` : ''
  const short =
    sameUnit && Number(product.quantity) < Number(order.quantity)
      ? ` Disponível agora: ${formatQuantity(product.quantity, product.unit)}.`
      : ''
  return `${price}${before}.${short} Você confere tudo antes de enviar.`
}

function Unavailable({ order, text }: { order: OrderDetail; text: string }) {
  return (
    <Shell text={text}>
      <Link to={`/produtores/${order.producer.id}`} className={linkClass}>
        Ver produtos do produtor
      </Link>
    </Shell>
  )
}

function Shell({ text, children }: { text: string; children?: ReactNode }) {
  return (
    <section
      aria-label="Comprar de novo"
      className="flex flex-col gap-3 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm"
    >
      <div>
        <h2 className="font-bold text-stone-900">Quer repetir a compra?</h2>
        <p className="mt-1 text-sm text-stone-700">{text}</p>
      </div>
      {children && <div>{children}</div>}
    </section>
  )
}

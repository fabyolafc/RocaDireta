import { Link, useParams } from 'react-router'

import { OrderForm } from '../components/OrderForm'
import { ProductGallery } from '../components/ProductGallery'
import { ErrorView, LoadingView } from '../components/StateViews'
import { Alert, Card } from '../components/ui'
import { useAuth } from '../contexts/authContext'
import { useAsync } from '../hooks/useAsync'
import { productService } from '../services/productService'
import { formatDate, formatPricePerUnit, formatQuantity } from '../utils/format'

export function ProductDetailPage() {
  const { id = '' } = useParams()
  const { user } = useAuth()
  const { state, reload } = useAsync(() => productService.get(id), id)

  if (state.status === 'loading') return <LoadingView />
  if (state.status === 'error') {
    return state.error.status === 404 || state.error.status === 400 ? (
      <div className="py-8 text-center">
        <p className="mb-2 font-semibold text-stone-800">Produto não encontrado ou indisponível.</p>
        <Link to="/produtos" className="text-green-800 underline">
          Ver outros produtos
        </Link>
      </div>
    ) : (
      <ErrorView message={state.error.message} onRetry={reload} />
    )
  }

  const product = state.data.product
  const isOwner = user?.id === product.producer.id
  const soldOut = Number(product.quantity) <= 0

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <Link to="/produtos" className="text-sm text-green-800 underline">
        ← Voltar aos produtos
      </Link>

      {product.status === 'INACTIVE' && (
        <Alert tone="info">Este produto está desativado e não aparece no catálogo.</Alert>
      )}

      <ProductGallery product={product} />

      <Card>
        <p className="text-xs font-medium uppercase tracking-wide text-green-800">
          {product.category.name}
        </p>
        <h1 className="mt-1 text-2xl font-bold text-stone-900">{product.name}</h1>
        <p className="mt-3 text-3xl font-bold text-stone-900">
          {formatPricePerUnit(product.price, product.unit)}
        </p>

        <dl className="mt-6 grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-stone-500">Quantidade disponível</dt>
            <dd className="font-medium text-stone-900">
              {soldOut ? 'Esgotado' : formatQuantity(product.quantity, product.unit)}
            </dd>
          </div>
          <div>
            <dt className="text-stone-500">Disponível a partir de</dt>
            <dd className="font-medium text-stone-900">{formatDate(product.availableDate)}</dd>
          </div>
          <div>
            <dt className="text-stone-500">Como receber</dt>
            <dd className="font-medium text-stone-900">
              {[product.pickupAvailable && 'Retirada no local', product.deliveryAvailable && 'Entrega']
                .filter(Boolean)
                .join(' ou ')}
            </dd>
          </div>
          <div>
            <dt className="text-stone-500">Produtor</dt>
            <dd className="font-medium text-stone-900">
              {product.producer.farmName ?? 'Produtor'} · {product.producer.city}–{product.producer.state}
            </dd>
          </div>
        </dl>

        {product.description && (
          <p className="mt-6 whitespace-pre-line text-stone-700">{product.description}</p>
        )}

        {isOwner && (
          <Link
            to={`/meus-produtos/${product.id}/editar`}
            className="mt-6 inline-block rounded-lg bg-green-800 px-4 py-2.5 font-semibold text-white hover:bg-green-900"
          >
            Editar produto
          </Link>
        )}
      </Card>

      {user?.role === 'BUYER' && product.status === 'ACTIVE' && !soldOut && (
        <Card>
          <OrderForm product={product} />
        </Card>
      )}
      {!user && !soldOut && (
        <Alert tone="info">
          <Link to="/entrar" className="font-semibold underline">
            Entre
          </Link>{' '}
          como comprador para fazer um pedido.
        </Alert>
      )}
    </div>
  )
}

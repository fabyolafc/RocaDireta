import { Link, useParams, useSearchParams } from 'react-router'

import { OrderForm } from '../components/OrderForm'
import { ProducerCard } from '../components/ProducerCard'
import { ProductGallery } from '../components/ProductGallery'
import { ErrorView, LoadingView } from '../components/StateViews'
import { Alert, Card } from '../components/ui'
import { useAuth } from '../contexts/authContext'
import { useAsync } from '../hooks/useAsync'
import { usePageTitle } from '../hooks/usePageTitle'
import { productService } from '../services/productService'
import { readOrderPrefill } from '../utils/buyAgain'
import { formatDate, formatPricePerUnit, formatQuantity } from '../utils/format'

export function ProductDetailPage() {
  const { id = '' } = useParams()
  const [params] = useSearchParams()
  const { user } = useAuth()
  const { state, reload } = useAsync(() => productService.get(id), id)
  usePageTitle(state.status === 'success' ? state.data.product.name : undefined)

  if (state.status === 'loading') return <LoadingView />
  if (state.status === 'error') {
    return state.error.status === 404 || state.error.status === 400 ? (
      <div className="py-8 text-center">
        <h1 className="mb-2 text-2xl text-stone-900">Produto não encontrado ou indisponível.</h1>
        <Link to="/produtos" className="text-brand-800 underline">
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
    <div className="mx-auto flex max-w-6xl flex-col gap-4">
      <Link to="/produtos" className="self-start text-sm font-medium text-brand-800 hover:underline">
        ← Voltar aos produtos
      </Link>

      {product.status === 'INACTIVE' && (
        <Alert tone="info">Este produto está desativado e não aparece no catálogo.</Alert>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-2">
      <div className="lg:sticky lg:top-24">
        <ProductGallery product={product} />
      </div>

      <div className="flex flex-col gap-4">
      <Card>
        <p className="inline-block rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-900">
          {product.category.name}
        </p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-stone-900">{product.name}</h1>
        <p className="mt-3 text-4xl font-extrabold tracking-tight text-brand-900">
          {formatPricePerUnit(product.price, product.unit)}
        </p>

        <dl className="mt-6 grid gap-3 text-sm sm:grid-cols-2 [&>div]:rounded-2xl [&>div]:bg-stone-50 [&>div]:p-3">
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
            <dt className="text-stone-500">Onde fica</dt>
            <dd className="font-medium text-stone-900">
              {product.producer.city}–{product.producer.state}
            </dd>
          </div>
        </dl>

        {product.description && (
          <p className="mt-6 whitespace-pre-line text-stone-700">{product.description}</p>
        )}

        {product.inspectionDeclared && (
          <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
            <p className="font-semibold">
              Registro de inspeção sanitária informado pelo produtor
              {product.inspectionRegistry ? `: ${product.inspectionRegistry}` : '.'}
            </p>
            <p className="mt-1">
              O RoçaDireta não verifica esse registro. Na dúvida, peça ao produtor o número e confira o selo
              (SIM, SIE ou SIF) na embalagem.
            </p>
          </div>
        )}

        {isOwner && (
          <Link
            to={`/meus-produtos/${product.id}/editar`}
            className="mt-6 inline-flex min-h-11 items-center rounded-xl bg-brand-800 px-5 py-2.5 font-semibold text-white shadow-sm hover:bg-brand-900"
          >
            Editar produto
          </Link>
        )}
      </Card>

      {user?.role === 'BUYER' && product.status === 'ACTIVE' && !soldOut && (
        <Card>
          <OrderForm key={product.id} product={product} prefill={readOrderPrefill(params)} />
        </Card>
      )}
      {!user && !soldOut && (
        <Alert tone="info">
          <Link to="/entrar" state={{ from: `/produtos/${product.id}` }} className="font-semibold underline">
            Entre
          </Link>{' '}
          como comprador para fazer um pedido.
        </Alert>
      )}

      <ProducerCard product={product} />
      </div>
      </div>
    </div>
  )
}

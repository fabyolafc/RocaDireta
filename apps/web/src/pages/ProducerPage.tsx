import { useState } from 'react'
import { Link, useParams } from 'react-router'

import { FavoriteButton } from '../components/FavoriteButton'
import { Pagination } from '../components/Pagination'
import { ProductCard } from '../components/ProductCard'
import { ReviewItem } from '../components/ReviewList'
import { RatingSummaryText } from '../components/Stars'
import { EmptyView, ErrorView, LoadingView, ProductGridSkeleton } from '../components/StateViews'
import { Button, Card } from '../components/ui'
import { UserAvatar } from '../components/UserAvatar'
import { useAsync } from '../hooks/useAsync'
import { usePagedList } from '../hooks/usePagedList'
import { usePageTitle } from '../hooks/usePageTitle'
import { productService } from '../services/productService'
import { reputationService } from '../services/reputationService'
import type { Review } from '../types/reputation'

const sinceFormat = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'America/Sao_Paulo' })

/** Perfil público do produtor: apresentação, nota, produtos ativos e avaliações. */
export function ProducerPage() {
  const { id = '' } = useParams()
  // A chave inclui o id: trocar de produtor refaz a busca.
  const { state, reload } = useAsync(() => reputationService.producer(id), `producer:${id}`)
  usePageTitle(state.status === 'success' ? state.data.producer.farmName ?? state.data.producer.firstName : undefined)

  if (state.status === 'loading') return <LoadingView />
  if (state.status === 'error') {
    return state.error.status === 404 || state.error.status === 400 ? (
      <div className="py-8 text-center">
        <h1 className="mb-2 text-2xl text-stone-900">Produtor não encontrado.</h1>
        <Link to="/produtos" className="text-brand-800 underline">
          Ver produtos
        </Link>
      </div>
    ) : (
      <ErrorView message={state.error.message} onRetry={reload} />
    )
  }

  const producer = state.data.producer
  const title = producer.farmName ?? producer.firstName

  return (
    <div className="flex flex-col gap-8">
      <Card>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-center gap-4">
            <UserAvatar avatarId={producer.avatarId} name={producer.firstName} className="size-20 text-3xl" />
            <div className="min-w-0">
              <h1 className="font-display text-3xl text-stone-900">{title}</h1>
              {producer.farmName && <p className="text-stone-700">por {producer.firstName}</p>}
              {producer.slogan && <p className="text-sm italic text-brand-800">“{producer.slogan}”</p>}
              <p className="mt-1 text-sm text-stone-600">
                {producer.city}–{producer.state} · no RoçaDireta desde {sinceFormat.format(new Date(producer.memberSince))}
              </p>
              <div className="mt-2">
                <RatingSummaryText {...producer.rating} />
              </div>
            </div>
          </div>
          {producer.isFavorite !== null && <FavoriteButton producerId={producer.id} initial={producer.isFavorite} />}
        </div>
        {producer.productionType && (
          <p className="mt-4 inline-block rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-900">
            Produção: {producer.productionType}
          </p>
        )}
        {producer.about && <p className="mt-4 whitespace-pre-line text-stone-700">{producer.about}</p>}
      </Card>

      <ProducerProducts producerId={producer.id} />
      <ProducerReviews producerId={producer.id} total={producer.rating.count} />
    </div>
  )
}

function ProducerProducts({ producerId }: { producerId: string }) {
  const { state, reload, goToPage } = usePagedList(
    (page) => productService.search({ producerId, page }),
    `producer-products:${producerId}`,
    'produtos-produtor',
  )
  return (
    <section aria-labelledby="produtos-produtor">
      <h2 id="produtos-produtor" tabIndex={-1} className="mb-4 scroll-mt-24 outline-none font-display text-2xl text-stone-900">
        Produtos disponíveis
      </h2>
      {state.status === 'loading' && <ProductGridSkeleton count={4} />}
      {state.status === 'error' && <ErrorView message={state.error.message} onRetry={reload} />}
      {state.status === 'success' && state.data.items.length === 0 && (
        <EmptyView title="Nenhum produto disponível agora.">Volte mais tarde ou salve o produtor nos favoritos.</EmptyView>
      )}
      {state.status === 'success' && state.data.items.length > 0 && (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {state.data.items.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </ul>
      )}
      {state.status === 'success' && (
        <div className="mt-6">
          <Pagination data={state.data} onChange={goToPage} />
        </div>
      )}
    </section>
  )
}

function ProducerReviews({ producerId, total }: { producerId: string; total: number }) {
  const [page, setPage] = useState(1)
  const [earlier, setEarlier] = useState<Review[]>([])
  const { state, reload } = useAsync(
    () => reputationService.producerReviews(producerId, page),
    `producer-reviews:${producerId}:${page}`,
  )
  const items = state.status === 'success' ? [...earlier, ...state.data.items] : earlier

  return (
    <section aria-labelledby="avaliacoes-produtor">
      <h2 id="avaliacoes-produtor" className="mb-4 font-display text-2xl text-stone-900">
        Avaliações {total > 0 && <span className="text-lg text-stone-600">({total})</span>}
      </h2>
      {total === 0 ? (
        <p className="text-stone-600">Este produtor ainda não recebeu avaliações.</p>
      ) : (
        <Card>
          <ul className="flex flex-col divide-y divide-stone-200">
            {items.map((review) => (
              <li key={review.id} className="py-4 first:pt-0 last:pb-0">
                <ReviewItem review={review} />
              </li>
            ))}
          </ul>
          {state.status === 'loading' && <LoadingView label="Carregando avaliações…" />}
          {state.status === 'error' && <ErrorView message={state.error.message} onRetry={reload} />}
          {state.status === 'success' && state.data.page < state.data.totalPages && (
            <Button
              variant="secondary"
              className="mt-4"
              onClick={() => {
                setEarlier(items)
                setPage(page + 1)
              }}
            >
              Ver mais avaliações
            </Button>
          )}
        </Card>
      )}
    </section>
  )
}

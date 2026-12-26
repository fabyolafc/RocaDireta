import { Link } from 'react-router'

import { ContactCard } from '../components/ContactCard'
import { Pagination } from '../components/Pagination'
import { EmptyView, ErrorView, LoadingView } from '../components/StateViews'
import { usePagedList } from '../hooks/usePagedList'
import { usePageTitle } from '../hooks/usePageTitle'
import { demandService } from '../services/demandService'
import { INTEREST_STATUS_LABELS } from '../types/demand'
import { formatDate, formatPricePerUnit, formatQuantity } from '../utils/format'

export function MyOffersPage() {
  usePageTitle('Minhas ofertas')
  const { state, reload, goToPage } = usePagedList(demandService.myOffers, 'my-offers')

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-extrabold tracking-tight text-stone-900">Minhas ofertas</h1>
        <Link to="/demandas" className="rounded-lg bg-brand-800 px-4 py-2.5 font-semibold text-white hover:bg-brand-900">
          Ver demandas abertas
        </Link>
      </div>

      {state.status === 'loading' && <LoadingView />}
      {state.status === 'error' && <ErrorView message={state.error.message} onRetry={reload} />}
      {state.status === 'success' && state.data.items.length === 0 && (
        <EmptyView title="Você ainda não enviou ofertas.">
          Veja o que compradores da sua região estão procurando e faça uma oferta.
        </EmptyView>
      )}
      {state.status === 'success' && state.data.items.length > 0 && (
        <ul className="flex flex-col gap-3">
          {state.data.items.map((offer) => (
            <li key={offer.id} className="rounded-2xl border border-ink/10 bg-white p-4 shadow-feira">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <Link to={`/demandas/${offer.demand.id}`} className="font-semibold text-stone-900 underline-offset-2 hover:underline">
                    {offer.demand.productName}
                  </Link>
                  <p className="text-sm text-stone-600">
                    {offer.demand.deliveryCity}–{offer.demand.deliveryState} · até {formatDate(offer.demand.neededUntil)}
                  </p>
                  <p className="text-stone-800">
                    Você ofertou {formatQuantity(offer.quantityOffered, offer.demand.unit)} por{' '}
                    {formatPricePerUnit(offer.priceOffered, offer.demand.unit)}
                  </p>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                    offer.status === 'ACCEPTED' ? 'bg-moss-100 text-moss-900' : 'bg-stone-100 text-stone-700'
                  }`}
                >
                  {INTEREST_STATUS_LABELS[offer.status]}
                </span>
              </div>
              {offer.contact && (
                <div className="mt-3">
                  <ContactCard contact={offer.contact} title="Oferta aceita! Contato do comprador:" />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {state.status === 'success' && <Pagination data={state.data} onChange={goToPage} />}
    </div>
  )
}

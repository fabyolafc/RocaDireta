import { Link } from 'react-router'

import { DemandCard } from '../components/DemandCard'
import { Pagination } from '../components/Pagination'
import { EmptyView, ErrorView, LoadingView } from '../components/StateViews'
import { usePagedList } from '../hooks/usePagedList'
import { usePageTitle } from '../hooks/usePageTitle'
import { demandService } from '../services/demandService'

export function MyDemandsPage() {
  usePageTitle('Minhas demandas')
  const { state, reload, goToPage } = usePagedList(demandService.mine, 'my-demands')

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-extrabold tracking-tight text-stone-900">Minhas demandas</h1>
        <Link
          to="/minhas-demandas/nova"
          className="rounded-lg bg-brand-800 px-4 py-2.5 font-semibold text-white hover:bg-brand-900"
        >
          + Nova demanda
        </Link>
      </div>

      {state.status === 'loading' && <LoadingView />}
      {state.status === 'error' && <ErrorView message={state.error.message} onRetry={reload} />}
      {state.status === 'success' && state.data.items.length === 0 && (
        <EmptyView title="Você ainda não publicou nenhuma demanda.">
          Diga o que precisa comprar e receba ofertas de produtores da região.
        </EmptyView>
      )}
      {state.status === 'success' && state.data.items.length > 0 && (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {state.data.items.map((d) => (
            <DemandCard key={d.id} demand={d} showStatus />
          ))}
        </ul>
      )}
      {state.status === 'success' && <Pagination data={state.data} onChange={goToPage} />}
    </div>
  )
}

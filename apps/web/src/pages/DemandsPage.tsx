import { useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router'

import { DemandCard } from '../components/DemandCard'
import { SelectField, TextField } from '../components/FormField'
import { Pagination } from '../components/Pagination'
import { EmptyView, ErrorView, LoadingView } from '../components/StateViews'
import { Button } from '../components/ui'
import { usePagedList } from '../hooks/usePagedList'
import { usePageTitle } from '../hooks/usePageTitle'
import { demandService } from '../services/demandService'
import { BRAZILIAN_STATES } from '../types/auth'

/** Mural de demandas abertas, para produtores encontrarem compradores. */
export function DemandsPage() {
  usePageTitle('Demandas de compradores')
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const state = params.get('state') ?? ''
  const [query, setQuery] = useState(q)

  const { goToPage, ...result } = usePagedList(
    (page) => demandService.search({ q: q || undefined, state: state || undefined, page }),
    params.toString(),
  )

  function setParam(name: string, value: string) {
    const next = new URLSearchParams(params)
    if (value) next.set(name, value)
    else next.delete(name)
    next.delete('page')
    setParams(next)
  }

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setParam('q', query.trim())
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-stone-900">Demandas de compradores</h1>
        <p className="text-stone-600">Restaurantes, mercados e consumidores dizendo o que precisam.</p>
      </div>

      <form onSubmit={handleSearch} role="search" className="grid grid-cols-[1fr_6rem] gap-3 sm:grid-cols-[1fr_8rem_auto]">
        <TextField
          label="Produto"
          type="search"
          placeholder="Ex.: tomate, ovos"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <SelectField label="UF" value={state} onChange={(e) => setParam('state', e.target.value)}>
          <option value="">Todas</option>
          {BRAZILIAN_STATES.map((uf) => (
            <option key={uf} value={uf}>
              {uf}
            </option>
          ))}
        </SelectField>
        <Button type="submit" className="col-span-2 self-end sm:col-span-1">
          Buscar
        </Button>
      </form>

      {result.state.status === 'loading' && <LoadingView label="Buscando demandas…" />}
      {result.state.status === 'error' && (
        <ErrorView message={result.state.error.message} onRetry={result.reload} />
      )}
      {result.state.status === 'success' && result.state.data.items.length === 0 && (
        <EmptyView title="Nenhuma demanda aberta encontrada.">
          {q || state ? 'Tente outro produto ou outra UF.' : 'Volte mais tarde: novas demandas chegam sempre.'}
        </EmptyView>
      )}
      {result.state.status === 'success' && result.state.data.items.length > 0 && (
        <>
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {result.state.data.items.map((d) => (
              <DemandCard key={d.id} demand={d} />
            ))}
          </ul>
          <Pagination data={result.state.data} onChange={goToPage} />
        </>
      )}
    </div>
  )
}

import { useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router'

import { SelectField, TextField } from '../components/FormField'
import { LocationFields } from '../components/LocationFields'
import { ProductCard } from '../components/ProductCard'
import { EmptyView, ErrorView, LoadingView } from '../components/StateViews'
import { Button } from '../components/ui'
import { useAsync } from '../hooks/useAsync'
import { productService } from '../services/productService'
import { isProductSort, type ProductSort } from '../types/product'

const SORT_LABELS: Record<ProductSort, string> = {
  recent: 'Mais recentes',
  price_asc: 'Menor preço',
  price_desc: 'Maior preço',
}

// Os filtros ficam na URL: dá para compartilhar uma busca e voltar a ela.
export function CatalogPage() {
  const [params, setParams] = useSearchParams()
  const sortParam = params.get('sort')
  const filters = {
    q: params.get('q') ?? '',
    categoryId: params.get('categoryId') ?? '',
    state: params.get('state') ?? '',
    city: params.get('city') ?? '',
    delivery: params.get('delivery') === 'true',
    sort: isProductSort(sortParam) ? sortParam : 'recent',
    page: Math.max(1, Number(params.get('page')) || 1),
  }
  const [query, setQuery] = useState(filters.q)

  const categories = useAsync(() => productService.categories(), 'categories')
  const { state, reload } = useAsync(
    () =>
      productService.search({
        q: filters.q || undefined,
        categoryId: filters.categoryId || undefined,
        state: filters.state || undefined,
        city: (filters.state && filters.city) || undefined,
        delivery: filters.delivery || undefined,
        sort: filters.sort,
        page: filters.page,
      }),
    params.toString(),
  )

  function setFilter(name: string, value: string) {
    const next = new URLSearchParams(params)
    if (value) next.set(name, value)
    else next.delete(name)
    next.delete('page')
    setParams(next)
  }

  // UF e cidade mudam juntas: trocar a UF limpa a cidade.
  function setLocation({ state: uf, city }: { state: string; city: string }) {
    const next = new URLSearchParams(params)
    if (uf) next.set('state', uf)
    else next.delete('state')
    if (city) next.set('city', city)
    else next.delete('city')
    next.delete('page')
    setParams(next)
  }

  function goToPage(page: number) {
    const next = new URLSearchParams(params)
    next.set('page', String(page))
    setParams(next)
    window.scrollTo({ top: 0 })
  }

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFilter('q', query.trim())
  }

  const hasFilters = Boolean(filters.q || filters.categoryId || filters.state || filters.city || filters.delivery)

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-stone-900">Produtos do campo</h1>
        <p className="mt-1 text-stone-600">Direto de quem produz, com preço, quantidade e forma de entrega.</p>
      </div>

      <form onSubmit={handleSearch} role="search" className="flex gap-2">
        <div className="flex-1">
          <TextField
            label="Buscar produto"
            type="search"
            placeholder="Ex.: alface, ovos caipiras, mel"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <Button type="submit" className="self-end">
          Buscar
        </Button>
      </form>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1.6fr_1fr_auto]">
        <SelectField
          label="Categoria"
          value={filters.categoryId}
          onChange={(e) => setFilter('categoryId', e.target.value)}
        >
          <option value="">Todas</option>
          {categories.state.status === 'success' &&
            categories.state.data.items.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
        </SelectField>
        <LocationFields
          optional
          value={{ state: filters.state, city: filters.city }}
          onChange={setLocation}
        />
        <SelectField label="Ordenar" value={filters.sort} onChange={(e) => setFilter('sort', e.target.value)}>
          {Object.entries(SORT_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </SelectField>
        <label className="flex min-h-12 items-center gap-2 self-end rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm text-stone-800 shadow-sm">
          <input
            type="checkbox"
            checked={filters.delivery}
            onChange={(e) => setFilter('delivery', e.target.checked ? 'true' : '')}
            className="size-4 accent-green-800"
          />
          Com entrega
        </label>
      </div>

      {state.status === 'loading' && <LoadingView label="Buscando produtos…" />}
      {state.status === 'error' && <ErrorView message={state.error.message} onRetry={reload} />}
      {state.status === 'success' && state.data.items.length === 0 && (
        <EmptyView title="Nenhum produto encontrado.">
          {hasFilters
            ? 'Tente outros termos ou remova alguns filtros.'
            : 'Ainda não há produtos publicados. Volte em breve!'}
        </EmptyView>
      )}
      {state.status === 'success' && state.data.items.length > 0 && (
        <>
          <p className="text-sm text-stone-600" aria-live="polite">
            {state.data.total} {state.data.total === 1 ? 'produto encontrado' : 'produtos encontrados'}
          </p>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {state.data.items.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </ul>
          {state.data.totalPages > 1 && (
            <nav aria-label="Paginação" className="flex items-center justify-center gap-3">
              <Button
                variant="secondary"
                disabled={state.data.page <= 1}
                onClick={() => goToPage(state.data.page - 1)}
              >
                Anterior
              </Button>
              <span className="text-sm text-stone-700">
                Página {state.data.page} de {state.data.totalPages}
              </span>
              <Button
                variant="secondary"
                disabled={state.data.page >= state.data.totalPages}
                onClick={() => goToPage(state.data.page + 1)}
              >
                Próxima
              </Button>
            </nav>
          )}
        </>
      )}
    </div>
  )
}

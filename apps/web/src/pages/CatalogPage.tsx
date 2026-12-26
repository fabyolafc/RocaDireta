import { useState, type FormEvent, type ReactNode } from 'react'
import { useSearchParams } from 'react-router'

import { SelectField, TextField } from '../components/FormField'
import { LocationFields } from '../components/LocationFields'
import { ProductCard } from '../components/ProductCard'
import { EmptyView, ErrorView, ProductGridSkeleton } from '../components/StateViews'
import { Button } from '../components/ui'
import { useAsync } from '../hooks/useAsync'
import { usePageTitle } from '../hooks/usePageTitle'
import { productService } from '../services/productService'
import { isProductSort, type ProductSort } from '../types/product'
import { categoryEmoji } from '../utils/category'

const SORT_LABELS: Record<ProductSort, string> = {
  recent: 'Mais recentes',
  price_asc: 'Menor preço',
  price_desc: 'Maior preço',
}

// Os filtros ficam na URL: dá para compartilhar uma busca e voltar a ela.
export function CatalogPage() {
  usePageTitle('Produtos do campo')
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

  function clearFilters() {
    const next = new URLSearchParams()
    if (filters.sort !== 'recent') next.set('sort', filters.sort)
    setQuery('')
    setParams(next)
  }

  const hasFilters = Boolean(filters.q || filters.categoryId || filters.state || filters.city || filters.delivery)
  const hasChipFilters = Boolean(filters.categoryId || filters.state || filters.delivery)
  const categoryName =
    categories.state.status === 'success'
      ? categories.state.data.items.find((c) => c.id === filters.categoryId)?.name
      : undefined

  return (
    <div className="flex flex-col gap-6">
      <div className="relative overflow-hidden rounded-2xl border border-ink/10 bg-brand-800 text-white shadow-feira">
        <div aria-hidden="true" className="toldo" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-4 right-4 text-[7rem] leading-none opacity-20">
          🧺
        </div>
        <div className="relative px-6 pb-8 pt-4 sm:px-8">
        <h1 className="text-3xl sm:text-5xl">Produtos do campo</h1>
        <p className="mt-2 text-brand-50">Direto de quem produz, com preço, quantidade e forma de entrega.</p>
        </div>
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

      {categories.state.status === 'success' && (
        <div
          role="group"
          aria-label="Filtrar por categoria"
          className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-4 sm:overflow-visible sm:px-0 lg:grid-cols-6"
        >
          <CategoryChip active={!filters.categoryId} emoji="🧺" onClick={() => setFilter('categoryId', '')}>
            Todas
          </CategoryChip>
          {categories.state.data.items.map((c) => (
            <CategoryChip
              key={c.id}
              active={filters.categoryId === c.id}
              emoji={categoryEmoji(c.icon)}
              onClick={() => setFilter('categoryId', c.id)}
            >
              {c.name}
            </CategoryChip>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_auto]">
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
            className="size-4 accent-brand-800"
          />
          Com entrega
        </label>
      </div>

      {/* A busca por texto já aparece no campo; aqui só os demais filtros. */}
      {hasChipFilters && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-stone-600">Filtros:</span>
          {filters.categoryId && (
            <ActiveFilter label={categoryName ?? 'Categoria'} onRemove={() => setFilter('categoryId', '')} />
          )}
          {filters.state && (
            <ActiveFilter
              label={filters.city ? `${filters.city}–${filters.state}` : filters.state}
              onRemove={() => setLocation({ state: '', city: '' })}
            />
          )}
          {filters.delivery && <ActiveFilter label="Com entrega" onRemove={() => setFilter('delivery', '')} />}
          <button
            type="button"
            onClick={clearFilters}
            className="rounded-full px-3 py-1.5 font-semibold text-brand-800 hover:bg-brand-50"
          >
            Limpar tudo
          </button>
        </div>
      )}

      {state.status === 'loading' && <ProductGridSkeleton label="Buscando produtos…" />}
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
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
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

/** Cartão de categoria no mesmo estilo da página inicial; o ativo fica verde. */
function CategoryChip({
  active,
  emoji,
  onClick,
  children,
}: {
  active: boolean
  emoji: string
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`group flex shrink-0 items-center gap-2 rounded-xl border border-ink/10 p-2 pr-3 text-left shadow-feira-sm transition hover:-translate-y-px hover:shadow-feira focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-800 sm:pr-2 ${
        active
          ? 'bg-amber-300 text-ink'
          : 'bg-white text-stone-800'
      }`}
    >
      <span
        aria-hidden="true"
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-lg transition group-hover:scale-110 ${
          active ? 'bg-white/60' : 'bg-cream'
        }`}
      >
        {emoji}
      </span>
      <span className="whitespace-nowrap text-xs font-bold leading-tight sm:whitespace-normal">{children}</span>
    </button>
  )
}

function ActiveFilter({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-brand-100 py-1 pl-3 pr-1 font-medium text-brand-900">
      {label}
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remover filtro ${label}`}
        className="flex h-6 w-6 items-center justify-center rounded-full hover:bg-brand-200"
      >
        <span aria-hidden="true">×</span>
      </button>
    </span>
  )
}

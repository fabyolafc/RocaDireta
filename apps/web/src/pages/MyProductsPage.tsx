import { useState } from 'react'
import { Link } from 'react-router'

import { Pagination } from '../components/Pagination'
import { ProductPhoto } from '../components/ProductPhoto'
import { EmptyView, ErrorView, LoadingView } from '../components/StateViews'
import { Alert, Button } from '../components/ui'
import { usePagedList } from '../hooks/usePagedList'
import { usePageTitle } from '../hooks/usePageTitle'
import { ApiError } from '../services/httpClient'
import { productService } from '../services/productService'
import type { Product } from '../types/product'
import { formatPricePerUnit, formatQuantity } from '../utils/format'

export function MyProductsPage() {
  usePageTitle('Meus produtos')
  const { state, reload, goToPage } = usePagedList(productService.mine, 'mine')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  async function toggleStatus(product: Product) {
    setBusyId(product.id)
    setActionError(null)
    setNotice(null)
    const activate = product.status !== 'ACTIVE'
    try {
      await productService.update(product.id, {
        status: activate ? 'ACTIVE' : 'INACTIVE',
      })
      // A lista mostra os ativos primeiro: o produto pode ter mudado de página.
      setNotice(
        activate
          ? `“${product.name}” foi reativado e está no início da lista.`
          : `“${product.name}” foi desativado. Os desativados ficam depois dos ativos.`,
      )
      reload()
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Não foi possível alterar o produto.')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-extrabold tracking-tight text-stone-900">Meus produtos</h1>
        <Link
          to="/meus-produtos/novo"
          className="rounded-lg bg-brand-800 px-4 py-2.5 font-semibold text-white hover:bg-brand-900"
        >
          + Novo produto
        </Link>
      </div>

      {actionError && <Alert tone="error">{actionError}</Alert>}
      {notice && <Alert tone="success">{notice}</Alert>}
      {state.status === 'loading' && <LoadingView />}
      {state.status === 'error' && <ErrorView message={state.error.message} onRetry={reload} />}
      {state.status === 'success' && state.data.items.length === 0 && (
        <EmptyView title="Você ainda não publicou nenhum produto.">
          Publique o que você colheu para que compradores da sua região encontrem.
        </EmptyView>
      )}
      {state.status === 'success' && state.data.items.length > 0 && (
        <ul className="flex flex-col gap-3">
          {state.data.items.map((product) => {
            const active = product.status === 'ACTIVE'
            const soldOut = Number(product.quantity) <= 0
            return (
              <li
                key={product.id}
                className="flex flex-col gap-3 rounded-2xl border border-ink/10 bg-white p-4 shadow-feira sm:flex-row sm:items-center"
              >
                <ProductPhoto
                  image={product.images[0]}
                  name={product.name}
                  className="h-16 w-16 shrink-0 rounded-lg text-2xl"
                />
                <div className="flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link to={`/produtos/${product.id}`} className="font-semibold text-stone-900 underline-offset-2 hover:underline">
                      {product.name}
                    </Link>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                        active ? 'bg-moss-100 text-moss-900' : 'bg-stone-200 text-stone-700'
                      }`}
                    >
                      {active ? 'Ativo' : 'Desativado'}
                    </span>
                    {active && soldOut && (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900">
                        Esgotado (fora do catálogo)
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-stone-600">
                    {formatPricePerUnit(product.price, product.unit)} ·{' '}
                    {formatQuantity(product.quantity, product.unit)}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Link
                    to={`/meus-produtos/${product.id}/editar`}
                    className="rounded-lg border border-stone-300 bg-white px-4 py-2.5 text-sm font-semibold text-stone-800 hover:bg-stone-100"
                  >
                    Editar
                  </Link>
                  <Button
                    variant="secondary"
                    className="text-sm"
                    loading={busyId === product.id}
                    onClick={() => toggleStatus(product)}
                  >
                    {active ? 'Desativar' : 'Reativar'}
                  </Button>
                </div>
              </li>
            )
          })}
        </ul>
      )}
      {state.status === 'success' && <Pagination data={state.data} onChange={goToPage} />}
    </div>
  )
}

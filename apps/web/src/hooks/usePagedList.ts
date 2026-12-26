import { useEffect } from 'react'
import { useSearchParams } from 'react-router'

import type { Page } from '../types/product'
import { useAsync, type AsyncState } from './useAsync'

/** Maior página que a API aceita. */
const MAX_PAGE = 1000

function parsePage(value: string | null): number {
  const page = Math.trunc(Number(value))
  return page >= 1 ? Math.min(page, MAX_PAGE) : 1
}

/**
 * Lista paginada com a página na URL (`?page=2`): dá para compartilhar, e o
 * "voltar" do navegador volta de página. `key` resume os demais parâmetros da
 * busca; `targetId` é o elemento que recebe o foco ao trocar de página.
 */
export function usePagedList<T>(fetchPage: (page: number) => Promise<Page<T>>, key: string, targetId = 'conteudo') {
  const [params, setParams] = useSearchParams()
  const page = parsePage(params.get('page'))
  const { state: result, reload } = useAsync(() => fetchPage(page), `${key}|page=${page}`)

  // A página pode deixar de existir (link antigo, último item removido): em vez
  // de dizer que a lista está vazia, vai para a última que existe.
  const lastPage = result.status === 'success' ? result.data.totalPages : 0
  const pastTheEnd = lastPage > 0 && page > lastPage
  useEffect(() => {
    if (!pastTheEnd) return
    const next = new URLSearchParams(params)
    next.set('page', String(lastPage))
    setParams(next, { replace: true })
  }, [pastTheEnd, lastPage, params, setParams])

  function goToPage(target: number) {
    const next = new URLSearchParams(params)
    if (target > 1) next.set('page', String(target))
    else next.delete('page')
    setParams(next)
    // O botão clicado some enquanto carrega: leva a tela e o foco ao início da lista.
    const element = document.getElementById(targetId)
    if (targetId === 'conteudo') window.scrollTo({ top: 0, behavior: 'instant' })
    else element?.scrollIntoView({ block: 'start', behavior: 'instant' })
    element?.focus({ preventScroll: true })
  }

  const state: AsyncState<Page<T>> = pastTheEnd ? { status: 'loading' } : result
  return { state, reload, goToPage }
}

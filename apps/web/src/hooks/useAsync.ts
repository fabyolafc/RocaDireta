import { useCallback, useEffect, useRef, useState } from 'react'

import { ApiError } from '../services/httpClient'

export type AsyncState<T> =
  | { status: 'loading' }
  | { status: 'error'; error: ApiError }
  | { status: 'success'; data: T }

type Settled<T> = Exclude<AsyncState<T>, { status: 'loading' }>

/**
 * Executa uma busca e expõe carregando/erro/sucesso.
 * `key` resume os parâmetros da busca (ex.: a query string): quando muda,
 * a busca é refeita. "Carregando" é derivado na renderização (o resultado
 * guardado pertence a outra chave), e respostas antigas são descartadas.
 */
export function useAsync<T>(fn: () => Promise<T>, key: string) {
  const [reloadCount, setReloadCount] = useState(0)
  const [result, setResult] = useState<{ key: string; state: Settled<T> } | null>(null)
  const fnRef = useRef(fn)
  const requestKey = `${key}#${reloadCount}`

  useEffect(() => {
    fnRef.current = fn
  })

  useEffect(() => {
    let cancelled = false
    fnRef
      .current()
      .then((data) => {
        if (!cancelled) setResult({ key: requestKey, state: { status: 'success', data } })
      })
      .catch((err: unknown) => {
        if (cancelled) return
        const error =
          err instanceof ApiError
            ? err
            : new ApiError(0, 'UNKNOWN', 'Algo deu errado. Tente novamente.')
        setResult({ key: requestKey, state: { status: 'error', error } })
      })
    return () => {
      cancelled = true
    }
  }, [requestKey])

  const state: AsyncState<T> =
    result && result.key === requestKey ? result.state : { status: 'loading' }
  const reload = useCallback(() => setReloadCount((n) => n + 1), [])
  return { state, reload }
}

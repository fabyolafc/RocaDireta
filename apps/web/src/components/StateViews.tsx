import type { ReactNode } from 'react'

import { useSlowNotice } from '../hooks/useSlowNotice'
import { Alert, Button } from './ui'

/** A API no plano gratuito hiberna: explica a espera da primeira visita. */
function SlowServerNotice() {
  if (!useSlowNotice()) return null
  return (
    <p className="text-center text-sm text-stone-700">
      O servidor estava em repouso e está acordando. A primeira visita pode levar até um minuto.
    </p>
  )
}

export function LoadingView({ label = 'Carregando…' }: { label?: string }) {
  return (
    <div role="status" className="flex flex-col items-center gap-3 py-12 text-stone-600">
      <span
        aria-hidden="true"
        className="h-9 w-9 animate-spin rounded-full border-4 border-amber-200 border-t-brand-800"
      />
      {label}
      <SlowServerNotice />
    </div>
  )
}

/**
 * Esqueleto da grade de produtos: mostra o formato do conteúdo enquanto
 * carrega, o que parece mais rápido que um spinner em conexão lenta.
 */
export function ProductGridSkeleton({ count = 8, label = 'Carregando produtos…' }: { count?: number; label?: string }) {
  return (
    <div role="status">
      <span className="sr-only">{label}</span>
      <div className="mb-4 empty:hidden">
        <SlowServerNotice />
      </div>
      <ul aria-hidden="true" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: count }, (_, i) => (
          <li key={i} className="overflow-hidden rounded-2xl border border-ink/10 bg-white shadow-feira">
            <div className="aspect-[4/3] animate-pulse bg-stone-200/70" />
            <div className="flex flex-col gap-2 p-4">
              <div className="h-5 w-3/4 animate-pulse rounded bg-stone-200/70" />
              <div className="h-6 w-1/2 animate-pulse rounded bg-stone-200/70" />
              <div className="h-4 w-2/3 animate-pulse rounded bg-stone-200/70" />
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function ErrorView({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-start gap-3 py-4">
      <Alert tone="error">{message}</Alert>
      {onRetry && (
        <Button variant="secondary" onClick={onRetry}>
          Tentar de novo
        </Button>
      )}
    </div>
  )
}

export function EmptyView({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border-2 border-dashed border-stone-500 bg-white/70 px-4 py-12 text-center">
      <span aria-hidden="true" className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-2xl">
        🌱
      </span>
      <p className="font-display text-xl text-stone-900">{title}</p>
      {children && <div className="mt-2 text-sm text-stone-600">{children}</div>}
    </div>
  )
}

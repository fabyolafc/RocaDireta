import type { ReactNode } from 'react'

import { Alert, Button } from './ui'

export function LoadingView({ label = 'Carregando…' }: { label?: string }) {
  return (
    <div role="status" className="flex flex-col items-center gap-3 py-12 text-stone-600">
      <span
        aria-hidden="true"
        className="h-9 w-9 animate-spin rounded-full border-4 border-green-200 border-t-green-800"
      />
      {label}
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
    <div className="flex flex-col items-center rounded-3xl border border-dashed border-stone-300 bg-white px-4 py-12 text-center">
      <span aria-hidden="true" className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-green-50 text-2xl">
        🌱
      </span>
      <p className="text-lg font-semibold text-stone-800">{title}</p>
      {children && <div className="mt-2 text-sm text-stone-600">{children}</div>}
    </div>
  )
}

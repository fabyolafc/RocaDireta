import type { ButtonHTMLAttributes, ReactNode } from 'react'

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  loading?: boolean
  variant?: 'primary' | 'secondary'
}

export function Button({
  loading = false,
  variant = 'primary',
  disabled,
  children,
  className = '',
  ...props
}: ButtonProps) {
  const base =
    'inline-flex min-h-11 items-center justify-center rounded-xl px-5 py-2.5 text-base font-semibold ' +
    'transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ' +
    'disabled:cursor-not-allowed disabled:opacity-60'
  const styles =
    variant === 'primary'
      ? 'bg-green-800 text-white shadow-sm hover:bg-green-900 active:bg-green-950 focus-visible:outline-green-800'
      : 'border border-stone-300 bg-white text-stone-800 shadow-sm hover:border-stone-400 hover:bg-stone-50 focus-visible:outline-stone-500'
  return (
    <button
      className={`${base} ${styles} ${className}`}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? 'Aguarde…' : children}
    </button>
  )
}

const ALERT_STYLES = {
  error: 'border-red-200 bg-red-50 text-red-800',
  info: 'border-amber-200 bg-amber-50 text-amber-900',
  success: 'border-green-200 bg-green-50 text-green-900',
} as const

export function Alert({ tone, children }: { tone: keyof typeof ALERT_STYLES; children: ReactNode }) {
  const styles = ALERT_STYLES[tone]
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={`rounded-xl border p-3 text-sm ${styles}`}>
      {children}
    </div>
  )
}

export function Card({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-3xl border border-stone-200/80 bg-white p-5 shadow-sm sm:p-8">
      {children}
    </div>
  )
}

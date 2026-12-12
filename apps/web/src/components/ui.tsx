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
    'inline-flex min-h-11 items-center justify-center rounded-xl border-2 border-ink px-5 py-2.5 text-base font-bold ' +
    'shadow-feira-sm transition focus-visible:outline-2 focus-visible:outline-offset-2 ' +
    'hover:-translate-x-px hover:-translate-y-px hover:shadow-feira active:translate-x-0.5 active:translate-y-0.5 active:shadow-none ' +
    'disabled:cursor-not-allowed disabled:opacity-60 disabled:translate-none disabled:shadow-feira-sm'
  const styles =
    variant === 'primary'
      ? 'bg-brand-800 text-white hover:bg-brand-900 focus-visible:outline-brand-800'
      : 'bg-amber-300 text-ink hover:bg-amber-200 focus-visible:outline-stone-700'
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
  success: 'border-moss-200 bg-moss-50 text-moss-900',
} as const

export function Alert({ tone, children }: { tone: keyof typeof ALERT_STYLES; children: ReactNode }) {
  const styles = ALERT_STYLES[tone]
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={`rounded-xl border-2 p-3 text-sm ${styles}`}>
      {children}
    </div>
  )
}

export function Card({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-2xl border-2 border-ink bg-white p-5 shadow-feira sm:p-8">
      {children}
    </div>
  )
}

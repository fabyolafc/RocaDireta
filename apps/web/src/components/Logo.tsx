/** Marca do RoçaDireta: broto em um quadro arredondado + nome. */
export function LogoMark({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={className}>
      <rect width="32" height="32" rx="9" fill="#14532d" />
      <path fill="#86efac" d="M16 25c-5.5 0-9-3.4-9-9 5.5 0 9 3.4 9 9z" />
      <path fill="#facc15" d="M16 25c5.5 0 9-3.4 9-9-5.5 0-9 3.4-9 9z" />
      <path fill="#f0fdf4" d="M15.2 25V10.5a.8.8 0 0 1 1.6 0V25z" />
    </svg>
  )
}

export function Logo() {
  return (
    <span className="flex items-center gap-2">
      <LogoMark />
      <span className="text-lg font-extrabold tracking-tight text-green-950">
        Roça<span className="text-green-700">Direta</span>
      </span>
    </span>
  )
}

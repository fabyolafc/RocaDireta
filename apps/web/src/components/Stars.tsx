import { useId } from 'react'

const STAR_PATH = 'M12 2.5l2.94 5.96 6.56.95-4.75 4.63 1.12 6.54L12 17.5l-5.87 3.08 1.12-6.54L2.5 9.41l6.56-.95z'

const ratingFormat = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

function Star({ filled, className }: { filled: number; className: string }) {
  // filled de 0 a 1: preenchimento parcial para médias como 4,5.
  const id = useId()
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={id}>
          <stop offset={`${filled * 100}%`} stopColor="currentColor" />
          <stop offset={`${filled * 100}%`} stopColor="transparent" />
        </linearGradient>
      </defs>
      <path d={STAR_PATH} fill={`url(#${id})`} stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  )
}

/** Estrelas só para leitura, com o texto da nota para leitores de tela. */
export function StarRating({ value, size = 'md' }: { value: number; size?: 'sm' | 'md' }) {
  const className = size === 'sm' ? 'size-4' : 'size-5'
  return (
    <span className="inline-flex items-center text-amber-500" role="img" aria-label={`Nota ${ratingFormat.format(value)} de 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} filled={Math.max(0, Math.min(1, value - (n - 1)))} className={className} />
      ))}
    </span>
  )
}

/** Média e quantidade, ou "sem avaliações" quando ainda não há nenhuma. */
export function RatingSummaryText({ average, count }: { average: number | null; count: number }) {
  if (average === null || count === 0) return <span className="text-sm text-stone-600">Ainda sem avaliações</span>
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5 text-sm text-stone-700">
      <StarRating value={average} size="sm" />
      <span className="font-bold text-stone-900">{ratingFormat.format(average)}</span>
      <span>
        ({count} {count === 1 ? 'avaliação' : 'avaliações'})
      </span>
    </span>
  )
}

const LABELS = ['Muito ruim', 'Ruim', 'Regular', 'Bom', 'Excelente']

/**
 * Escolha da nota: um grupo de rádios (setas do teclado mudam a nota), com as
 * estrelas como aparência. Não depende de hover.
 */
export function StarInput({ value, onChange, error }: { value: number; onChange: (value: number) => void; error?: string }) {
  const name = useId()
  return (
    <fieldset>
      <legend className="mb-1 text-sm font-semibold text-stone-800">Sua nota</legend>
      <div className="flex items-center gap-1">
        {LABELS.map((label, index) => {
          const n = index + 1
          return (
            <label key={n} className="cursor-pointer rounded-lg p-1 text-amber-500 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand-800">
              <input
                type="radio"
                name={name}
                value={n}
                checked={value === n}
                onChange={() => onChange(n)}
                className="sr-only"
              />
              <span className="sr-only">
                {n} {n === 1 ? 'estrela' : 'estrelas'}: {label}
              </span>
              <Star filled={n <= value ? 1 : 0} className="size-9" />
            </label>
          )
        })}
        {value > 0 && <span className="ml-2 text-sm font-medium text-stone-700">{LABELS[value - 1]}</span>}
      </div>
      {error && <p className="mt-1 text-sm text-red-700">{error}</p>}
    </fieldset>
  )
}

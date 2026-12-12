import { useId } from 'react'

/**
 * Selo do RoçaDireta: quadro em degradê terracota, sol de colheita ao fundo e um
 * broto com duas folhas (verde e amarela). `useId` deixa os ids dos degradês
 * únicos, já que o selo aparece várias vezes na mesma página.
 */
export function LogoMark({ className = 'h-8 w-8' }: { className?: string }) {
  // Só letras, números, - e _: os ids do React trazem símbolos que quebram url(#...).
  const id = `logo${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  const bg = `${id}-bg`
  const sun = `${id}-sun`
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id={bg} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#c05427" />
          <stop offset="1" stopColor="#8a3517" />
        </linearGradient>
        <radialGradient id={sun} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#f7dc8a" />
          <stop offset="1" stopColor="#e8b225" />
        </radialGradient>
      </defs>
      <rect x="1" y="1" width="38" height="38" rx="10" fill={`url(#${bg})`} stroke="#2a1d14" strokeWidth="2" />
      {/* brilho suave no canto */}
      <path d="M0 12A12 12 0 0 1 12 0h16L0 26z" fill="#ffffff" opacity="0.07" />
      {/* sol nascendo atrás do broto */}
      <circle cx="30.5" cy="9.5" r="4.2" fill={`url(#${sun})`} opacity="0.95" />
      {/* chão */}
      <path d="M7 31.5c4-2 9-3 13-3s9 1 13 3" stroke="#f5e9d0" strokeWidth="1.6" strokeLinecap="round" fill="none" opacity="0.55" />
      {/* caule */}
      <path d="M20 30V17" stroke="#f7f0e1" strokeWidth="2" strokeLinecap="round" />
      {/* folhas */}
      <path d="M20 23c-6.2.3-9.6-2.8-10-8.6 6 .1 9.6 3 10 8.6z" fill="#c3d39a" />
      <path d="M20 21c4.6.2 7.3-2.1 7.6-6.4-4.5.1-7.3 2.3-7.6 6.4z" fill="#f2c955" />
    </svg>
  )
}

/**
 * Logotipo da navbar: selo + "Roça" em tinta e "Direta" em terracota, com o slogan
 * pequeno embaixo em telas maiores. O nome acessível fica no link que envolve
 * o logo ("RoçaDireta, página inicial").
 */
export function Logo() {
  return (
    <span className="group flex items-center gap-3">
      <span className="relative">
        <span
          aria-hidden="true"
          className="absolute -inset-1 rounded-2xl bg-gradient-to-br from-brand-400/40 to-amber-300/40 opacity-0 blur-md transition duration-300 group-hover:opacity-100"
        />
        <LogoMark className="relative h-11 w-11 transition-transform duration-300 group-hover:-rotate-3 group-hover:scale-105" />
      </span>
      <span className="flex flex-col">
        <span className="text-[1.45rem] leading-none tracking-tight">
          <span className="font-display text-ink">Roça</span>
          <span className="font-display text-brand-700">Direta</span>
        </span>
        <span className="mt-1.5 hidden items-center gap-1.5 text-[0.68rem] font-medium leading-none text-stone-500 sm:flex">
          <span aria-hidden="true" className="h-px w-3 bg-amber-400" />
          do produtor para quem compra
        </span>
      </span>
    </span>
  )
}

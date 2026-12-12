import type { ReactNode } from 'react'

import { LogoMark } from './Logo'

const POINTS = [
  'Venda e compre direto, sem atravessador',
  'Converse e combine a entrega no chat do pedido',
  'Demandas de restaurantes e mercados da sua região',
]

/** Moldura das telas de entrar e criar conta: marca ao lado, formulário em destaque. */
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto grid max-w-5xl overflow-hidden rounded-3xl border border-stone-200/80 bg-white shadow-sm lg:grid-cols-[1fr_1.1fr]">
      <aside className="relative hidden overflow-hidden bg-gradient-to-br from-green-900 via-green-800 to-emerald-700 p-10 text-white lg:flex lg:flex-col lg:justify-between">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-amber-300/20 blur-3xl"
        />
        <span className="relative w-fit rounded-2xl bg-white/15 p-2 ring-1 ring-white/25">
          <LogoMark className="h-12 w-12" />
        </span>
        <div className="relative">
          <p className="font-display text-3xl font-bold leading-tight tracking-tight">Do produtor para quem compra.</p>
          <ul className="mt-6 flex flex-col gap-3 text-green-50/90">
            {POINTS.map((point) => (
              <li key={point} className="flex gap-3">
                <span
                  aria-hidden="true"
                  className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-400 text-xs font-bold text-amber-950"
                >
                  ✓
                </span>
                {point}
              </li>
            ))}
          </ul>
        </div>
      </aside>
      <div className="p-6 sm:p-10">{children}</div>
    </div>
  )
}

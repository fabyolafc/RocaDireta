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
    <div className="mx-auto grid max-w-5xl overflow-hidden rounded-2xl border border-ink/10 bg-white shadow-feira lg:grid-cols-[1fr_1.1fr]">
      <aside className="relative hidden overflow-hidden border-r border-ink/10 bg-brand-800 text-white lg:flex lg:flex-col">
        <div aria-hidden="true" className="toldo" />
        <div className="flex flex-1 flex-col justify-between p-10 pt-6">
        <span className="relative w-fit rounded-2xl border border-ink/10 bg-cream p-2 shadow-feira-sm">
          <LogoMark className="h-12 w-12" />
        </span>
        <div className="relative">
          <p className="font-display text-4xl leading-tight">Do produtor para quem compra.</p>
          <ul className="mt-6 flex flex-col gap-3 text-brand-50">
            {POINTS.map((point) => (
              <li key={point} className="flex gap-3">
                <span
                  aria-hidden="true"
                  className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-ink/10 bg-amber-400 text-xs font-bold text-amber-950"
                >
                  ✓
                </span>
                {point}
              </li>
            ))}
          </ul>
        </div>
        </div>
      </aside>
      <div className="p-6 sm:p-10">{children}</div>
    </div>
  )
}

import type { ReactNode } from 'react'
import { Link } from 'react-router'

import { Card } from '../components/ui'
import { usePageTitle } from '../hooks/usePageTitle'
import { CONTACT_EMAIL, TERMS_VERSION_LABEL } from './legalInfo'

/** Moldura comum: título, data da versão, aviso de rascunho e contato. */
export function LegalLayout({ title, children }: { title: string; children: ReactNode }) {
  usePageTitle(title)
  return (
    <div className="mx-auto max-w-3xl">
      <Card>
        <article className="flex flex-col gap-5 text-stone-800 [&_h2]:mt-4 [&_h2]:font-display [&_h2]:text-2xl [&_h2]:text-stone-900 [&_li]:ml-5 [&_li]:list-disc [&_ul]:flex [&_ul]:flex-col [&_ul]:gap-1.5">
          <header className="flex flex-col gap-2">
            <h1 className="font-display text-3xl text-stone-900 sm:text-4xl">{title}</h1>
            <p className="text-sm text-stone-600">Versão de {TERMS_VERSION_LABEL}</p>
            <p className="rounded-xl border-2 border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
              Versão preliminar, ainda sem revisão jurídica. O texto pode mudar; quando mudar, avisaremos e a data da
              versão será atualizada.
            </p>
          </header>
          {children}
          <footer className="mt-4 border-t border-stone-200 pt-4 text-sm text-stone-600">
            Dúvidas ou pedidos: <a href={`mailto:${CONTACT_EMAIL}`} className="font-semibold text-brand-800 underline">{CONTACT_EMAIL}</a>.
            Veja também os <Link to="/termos" className="text-brand-800 underline">Termos de uso</Link> e a{' '}
            <Link to="/privacidade" className="text-brand-800 underline">Política de privacidade</Link>.
          </footer>
        </article>
      </Card>
    </div>
  )
}

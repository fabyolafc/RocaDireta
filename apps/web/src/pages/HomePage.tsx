import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'

import heroLarge from '../assets/campo-colheita-1672.webp'
import heroSmall from '../assets/campo-colheita-900.webp'
import { DemandCard } from '../components/DemandCard'
import { ProductCard } from '../components/ProductCard'
import { ProductGridSkeleton } from '../components/StateViews'
import { useAuth } from '../contexts/authContext'
import { useAsync } from '../hooks/useAsync'
import { demandService } from '../services/demandService'
import { productService } from '../services/productService'
import type { Page } from '../types/product'
import type { Demand } from '../types/demand'
import { assistantLink, HOME_ASSISTANT_EXAMPLES } from '../utils/assistant'
import { categoryEmoji } from '../utils/category'

const BUYER_STEPS = [
  ['Encontre ou peça', 'Busque no catálogo ou publique uma demanda com quantidade, prazo e preço máximo.'],
  ['Converse', 'Combine entrega, retirada e detalhes no chat do pedido, direto com o produtor.'],
  ['Receba', 'Acompanhe o pedido do aceite à entrega e compre de novo de quem você confia.'],
] as const

const PRODUCER_STEPS = [
  ['Anuncie', 'Publique o que colheu com fotos, preço, quantidade e formas de entrega.'],
  ['Encontre compradores', 'Veja demandas de restaurantes e mercados da sua região e envie ofertas.'],
  ['Venda sem atravessador', 'Aceite pedidos, combine pelo chat e controle o estoque em um só lugar.'],
] as const

/** O que a plataforma faz de verdade hoje; nada de números inventados. */
const HIGHLIGHTS = [
  ['🤝', 'Sem intermediário', 'O preço é combinado direto entre quem produz e quem compra.', 'bg-amber-300 -rotate-1'],
  ['💬', 'Converse antes', 'Tire dúvidas com o produtor no chat antes de fechar o pedido.', 'bg-brand-100 rotate-1'],
  ['📦', 'Pedido acompanhado', 'Do aceite à entrega, cada etapa fica registrada no pedido.', 'bg-moss-100 -rotate-1'],
] as const

/** O que uma demanda pede, escrito como na lousa da banca (modelo, não dado real). */
const DEMAND_TEMPLATE = ['o que você precisa', 'quanto', 'até quando', 'onde entregar'] as const

function Steps({ title, steps, tone }: { title: string; steps: readonly (readonly [string, string])[]; tone: 'brand' | 'amber' }) {
  const number = tone === 'brand' ? 'bg-brand-800 text-white' : 'bg-amber-400 text-ink'
  return (
    <div className="rounded-2xl border-2 border-ink bg-white p-6 shadow-feira sm:p-8">
      <h3 className="text-xl text-stone-900">{title}</h3>
      <ol className="mt-6 flex flex-col">
        {steps.map(([name, text], index) => (
          <li key={name} className="relative flex gap-4 pb-6 last:pb-0">
            {index < steps.length - 1 && (
              <span
                aria-hidden="true"
                className="absolute left-[1.15rem] top-11 h-[calc(100%-2.75rem)] border-l-2 border-dashed border-stone-400"
              />
            )}
            <span
              aria-hidden="true"
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-ink font-display text-lg ${number}`}
            >
              {index + 1}
            </span>
            <span>
              <span className="block font-bold text-stone-900">{name}</span>
              <span className="text-stone-700">{text}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  )
}

function SectionHeader({ id, title, subtitle, link }: { id: string; title: string; subtitle?: string; link?: { to: string; label: string } }) {
  return (
    <div className="flex items-end justify-between gap-4">
      <div>
        <h2 id={id} className="text-3xl text-stone-900 sm:text-4xl">
          {title}
        </h2>
        <span aria-hidden="true" className="mt-2 block h-1.5 w-16 rounded-full bg-brand-700" />
        {subtitle && <p className="mt-3 text-stone-700">{subtitle}</p>}
      </div>
      {link && (
        <Link
          to={link.to}
          className="shrink-0 rounded-lg border-2 border-ink bg-white px-3 py-1.5 text-sm font-bold text-stone-900 shadow-feira-sm transition hover:-translate-x-px hover:-translate-y-px hover:shadow-feira"
        >
          {link.label} →
        </Link>
      )}
    </div>
  )
}

function Categories() {
  const categories = useAsync(() => productService.categories(), 'categories')
  if (categories.state.status !== 'success' || categories.state.data.items.length === 0) return null
  return (
    <section aria-labelledby="home-categories" className="flex flex-col gap-6">
      <SectionHeader id="home-categories" title="Escolha sua banca" subtitle="Cada categoria é uma banca da feira. Entre e veja quem tem." />
      <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {categories.state.data.items.map((category) => (
          <li key={category.id}>
            <Link
              to={`/produtos?categoryId=${category.id}`}
              className="group flex h-full flex-col items-center gap-2 rounded-2xl border-2 border-ink bg-white px-3 pb-4 pt-5 text-center shadow-feira-sm transition hover:-translate-x-0.5 hover:-translate-y-0.5 hover:bg-amber-50 hover:shadow-feira focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-800"
            >
              <span
                aria-hidden="true"
                className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-ink bg-cream text-3xl transition group-hover:-rotate-6 group-hover:scale-110"
              >
                {categoryEmoji(category.icon)}
              </span>
              <span className="text-sm font-bold leading-tight text-stone-900">{category.name}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Para produtores logados: as demandas abertas mais recentes, direto na página inicial. */
function OpenDemands() {
  const demands = useAsync<Page<Demand>>(() => demandService.search({ page: 1, pageSize: 3 }), 'home-demands')
  return (
    <section aria-labelledby="home-demands" className="flex flex-col gap-6">
      <SectionHeader
        id="home-demands"
        title="Tem gente procurando"
        subtitle="Demandas abertas de compradores. Envie sua oferta."
        link={{ to: '/demandas', label: 'Ver demandas' }}
      />
      {demands.state.status === 'loading' && (
        <div role="status" className="grid gap-4 md:grid-cols-3">
          <span className="sr-only">Carregando demandas…</span>
          {[0, 1, 2].map((i) => (
            <div key={i} aria-hidden="true" className="h-44 animate-pulse rounded-2xl border-2 border-ink bg-stone-200/70" />
          ))}
        </div>
      )}
      {demands.state.status === 'error' && <p className="text-stone-700">Não foi possível carregar as demandas agora.</p>}
      {demands.state.status === 'success' &&
        (demands.state.data.items.length > 0 ? (
          <ul className="grid gap-4 md:grid-cols-3">
            {demands.state.data.items.map((demand) => (
              <DemandCard key={demand.id} demand={demand} />
            ))}
          </ul>
        ) : (
          <p className="rounded-2xl border-2 border-dashed border-stone-500 bg-white/70 p-6 text-center text-stone-700">
            Nenhuma demanda aberta no momento. Volte mais tarde!
          </p>
        ))}
    </section>
  )
}

/**
 * Para visitantes e compradores: convite para publicar uma demanda, desenhado
 * como a lousa de giz das bancas, com moldura de madeira.
 */
function DemandInvite({ loggedBuyer }: { loggedBuyer: boolean }) {
  return (
    <section className="rounded-3xl border-[10px] border-amber-800 bg-moss-900 p-6 text-cream shadow-feira-lg sm:p-10">
      <div className="grid items-center gap-8 md:grid-cols-[1.4fr_1fr]">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.2em] text-amber-300">Demanda reversa</p>
          <h2 className="mt-3 text-3xl leading-tight sm:text-4xl">Não achou? Diga o que precisa e os produtores vêm até você.</h2>
          <p className="mt-4 text-cream/90">
            Restaurantes, mercados e famílias publicam quantidade, prazo e preço máximo. Os produtores da região enviam
            ofertas e você escolhe a melhor.
          </p>
          <Link
            to={loggedBuyer ? '/minhas-demandas/nova' : '/cadastro'}
            className="mt-6 inline-flex rounded-xl border-2 border-ink bg-amber-400 px-5 py-3 font-bold text-ink shadow-feira transition hover:-translate-x-0.5 hover:-translate-y-0.5 hover:bg-amber-300"
          >
            {loggedBuyer ? 'Publicar uma demanda' : 'Criar conta e publicar'}
          </Link>
        </div>
        <div
          aria-hidden="true"
          className="hidden -rotate-2 rounded-xl border-2 border-dashed border-cream/40 p-6 font-display text-xl leading-relaxed text-cream/90 md:block"
        >
          <p className="text-2xl text-amber-300">Procura-se:</p>
          {DEMAND_TEMPLATE.map((line) => (
            <p key={line}>· {line}</p>
          ))}
        </div>
      </div>
    </section>
  )
}

export function HomePage() {
  const { status, user } = useAuth()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const latest = useAsync(() => productService.search({ sort: 'recent', page: 1, pageSize: 8 }), 'home-latest')

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const q = query.trim()
    navigate(q ? `/produtos?q=${encodeURIComponent(q)}` : '/produtos')
  }

  const loggedIn = status === 'authenticated' && user !== null
  const total = latest.state.status === 'success' ? latest.state.data.total : null

  return (
    <div className="flex flex-col gap-16">
      {/* Topo: uma barraca de feira, com toldo listrado, letreiro e a foto da colheita. */}
      <section className="overflow-hidden rounded-3xl border-2 border-ink bg-cream-deep shadow-feira-lg">
        <div aria-hidden="true" className="toldo" />
        <div className="grid items-center gap-10 px-5 pb-12 pt-6 sm:px-10 lg:grid-cols-[1.15fr_1fr] lg:pb-14">
          <div className="animate-fade-up min-w-0">
            <p className="inline-flex items-center gap-2 rounded-lg border-2 border-ink bg-moss-900 px-3 py-1 text-sm font-bold text-cream shadow-feira-sm">
              <span aria-hidden="true">🌱</span> Do produtor para quem compra
            </p>
            <h1 className="mt-6 text-balance text-[2.5rem] leading-[1.05] text-stone-900 sm:text-6xl lg:text-7xl">
              Comida fresca, <span className="text-brand-800">direto de quem planta.</span>
            </h1>
            <p className="mt-6 max-w-xl text-balance text-lg text-stone-800">
              Produtores anunciam o que colheram. Restaurantes, mercados e famílias encontram, conversam e fazem o
              pedido sem intermediário.
            </p>

            <form
              onSubmit={handleSearch}
              role="search"
              className="mt-8 flex max-w-xl gap-2 rounded-2xl border-2 border-ink bg-white p-2 shadow-feira"
            >
              <label htmlFor="home-search" className="sr-only">
                O que você procura?
              </label>
              <span aria-hidden="true" className="hidden items-center pl-2 text-xl sm:flex">
                🔎
              </span>
              <input
                id="home-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Alface, ovos caipiras, mel…"
                className="min-w-0 flex-1 rounded-xl px-2 text-base text-stone-900 placeholder:text-stone-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-700"
              />
              <button
                type="submit"
                className="shrink-0 rounded-xl border-2 border-ink bg-amber-400 px-4 py-3 font-bold text-ink transition hover:bg-amber-300 sm:px-5"
              >
                Buscar
              </button>
            </form>

            <div className="mt-6 flex flex-wrap items-center gap-3 text-sm font-bold">
              {loggedIn ? (
                <Link
                  to={user.role === 'PRODUCER' ? '/meus-produtos' : '/pedidos'}
                  className="rounded-xl border-2 border-ink bg-brand-800 px-4 py-2.5 text-white shadow-feira-sm transition hover:-translate-x-px hover:-translate-y-px hover:shadow-feira"
                >
                  {user.role === 'PRODUCER' ? 'Ir para meus produtos →' : 'Ver meus pedidos →'}
                </Link>
              ) : (
                <>
                  <Link
                    to="/cadastro"
                    className="rounded-xl border-2 border-ink bg-brand-800 px-4 py-2.5 text-white shadow-feira-sm transition hover:-translate-x-px hover:-translate-y-px hover:shadow-feira"
                  >
                    Criar conta grátis
                  </Link>
                  <Link
                    to="/entrar"
                    className="rounded-xl border-2 border-ink bg-white px-4 py-2.5 text-stone-900 shadow-feira-sm transition hover:-translate-x-px hover:-translate-y-px hover:shadow-feira"
                  >
                    Já tenho conta
                  </Link>
                </>
              )}
            </div>
          </div>

          <div className="relative mx-auto w-full min-w-0 max-w-md lg:max-w-none">
            {/* Foto decorativa: o texto ao lado já diz tudo, por isso alt vazio. */}
            <img
              src={heroLarge}
              srcSet={`${heroSmall} 900w, ${heroLarge} 1672w`}
              sizes="(min-width: 1024px) 520px, 90vw"
              alt=""
              fetchPriority="high"
              decoding="async"
              className="aspect-[4/5] w-full rotate-2 rounded-2xl border-2 border-ink object-cover object-[70%_center] shadow-feira-lg"
            />
            <p className="absolute -left-3 top-6 -rotate-6 rounded-lg border-2 border-ink bg-amber-400 px-4 py-2 font-display text-xl text-ink shadow-feira">
              Sem atravessador
            </p>
            {total !== null && total > 0 && (
              <p className="absolute -bottom-4 right-4 rotate-3 rounded-lg border-2 border-ink bg-white px-4 py-2 text-sm font-bold text-stone-900 shadow-feira">
                <span className="font-display text-2xl text-brand-800">{total}</span>{' '}
                {total === 1 ? 'produto publicado' : 'produtos publicados'}
              </p>
            )}
          </div>
        </div>
      </section>

      <ul className="grid gap-5 sm:grid-cols-3">
        {HIGHLIGHTS.map(([icon, title, text, style]) => (
          <li key={title} className={`flex gap-3 rounded-2xl border-2 border-ink p-5 shadow-feira ${style}`}>
            <span
              aria-hidden="true"
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-white text-2xl"
            >
              {icon}
            </span>
            <span>
              <span className="block font-display text-lg text-stone-900">{title}</span>
              <span className="text-sm text-stone-800">{text}</span>
            </span>
          </li>
        ))}
      </ul>

      <Categories />

      <section aria-labelledby="home-latest" className="flex flex-col gap-6">
        <SectionHeader
          id="home-latest"
          title="Chegou na feira"
          subtitle="Os anúncios mais recentes dos produtores."
          link={{ to: '/produtos', label: 'Ver todos' }}
        />
        {latest.state.status === 'loading' && <ProductGridSkeleton count={4} />}
        {latest.state.status === 'error' && <p className="text-stone-700">Não foi possível carregar os produtos agora.</p>}
        {latest.state.status === 'success' &&
          (latest.state.data.items.length > 0 ? (
            <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {latest.state.data.items.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </ul>
          ) : (
            <p className="rounded-2xl border-2 border-dashed border-stone-500 bg-white/70 p-6 text-center text-stone-700">
              Ainda não há produtos publicados. Que tal ser o primeiro produtor?
            </p>
          ))}
      </section>

      {loggedIn && user.role === 'PRODUCER' ? <OpenDemands /> : <DemandInvite loggedBuyer={loggedIn && user.role === 'BUYER'} />}

      <section aria-labelledby="home-how" className="flex flex-col gap-6">
        <SectionHeader id="home-how" title="Como funciona" subtitle="Poucos passos, do anúncio ao pedido entregue." />
        <div className="grid gap-6 md:grid-cols-2">
          <Steps title="Para quem compra" steps={BUYER_STEPS} tone="amber" />
          <Steps title="Para quem produz" steps={PRODUCER_STEPS} tone="brand" />
        </div>
      </section>

      <section className="overflow-hidden rounded-3xl border-2 border-ink bg-amber-300 shadow-feira-lg">
        <div className="grid gap-6 p-6 sm:p-10 md:grid-cols-[auto_1fr] md:items-start">
          <span
            aria-hidden="true"
            className="flex h-16 w-16 -rotate-6 items-center justify-center rounded-2xl border-2 border-ink bg-white text-4xl shadow-feira-sm"
          >
            💬
          </span>
          <div className="flex flex-col gap-5">
            <div>
              <p className="text-sm font-bold uppercase tracking-[0.2em] text-amber-900">Assistente com IA</p>
              <h2 className="mt-2 text-3xl text-ink sm:text-4xl">Não sabe por onde começar? Pergunte.</h2>
              <p className="mt-3 max-w-2xl text-amber-950">
                Ele busca nos dados reais da plataforma e só sugere: quem decide é você. Escolha uma pergunta para
                começar.
              </p>
            </div>
            <ul className="flex flex-wrap gap-2">
              {HOME_ASSISTANT_EXAMPLES.map((example) => (
                <li key={example}>
                  <Link
                    to={assistantLink(example)}
                    className="inline-flex rounded-xl border-2 border-ink bg-white px-4 py-2 text-sm font-semibold text-ink transition hover:-translate-y-px hover:bg-cream"
                  >
                    “{example}”
                  </Link>
                </li>
              ))}
            </ul>
            <Link
              to="/assistente"
              className="self-start rounded-xl border-2 border-ink bg-brand-800 px-5 py-3 font-bold text-white shadow-feira transition hover:-translate-x-0.5 hover:-translate-y-0.5 hover:bg-brand-900"
            >
              Falar com o assistente
            </Link>
          </div>
        </div>
      </section>
    </div>
  )
}

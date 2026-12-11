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
  ['🤝', 'Sem intermediário', 'O preço é combinado direto entre quem produz e quem compra.'],
  ['💬', 'Converse antes', 'Tire dúvidas com o produtor no chat antes de fechar o pedido.'],
  ['📦', 'Pedido acompanhado', 'Do aceite à entrega, cada etapa fica registrada no pedido.'],
] as const


function Steps({ title, steps, tone }: { title: string; steps: readonly (readonly [string, string])[]; tone: 'green' | 'amber' }) {
  const number = tone === 'green' ? 'bg-green-800 text-white' : 'bg-amber-400 text-amber-950'
  return (
    <div className="rounded-3xl border border-stone-200/80 bg-white p-6 shadow-sm sm:p-8">
      <h3 className="text-xl font-bold text-stone-900">{title}</h3>
      <ol className="mt-6 flex flex-col">
        {steps.map(([name, text], index) => (
          <li key={name} className="relative flex gap-4 pb-6 last:pb-0">
            {index < steps.length - 1 && (
              <span aria-hidden="true" className="absolute left-[1.1rem] top-10 h-[calc(100%-2.5rem)] w-px bg-stone-200" />
            )}
            <span
              aria-hidden="true"
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-bold ${number}`}
            >
              {index + 1}
            </span>
            <span>
              <span className="block font-semibold text-stone-900">{name}</span>
              <span className="text-stone-600">{text}</span>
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
        <h2 id={id} className="text-2xl font-bold text-stone-900 sm:text-3xl">
          {title}
        </h2>
        {subtitle && <p className="mt-1 text-stone-600">{subtitle}</p>}
      </div>
      {link && (
        <Link to={link.to} className="shrink-0 rounded-full px-3 py-1.5 font-semibold text-green-800 hover:bg-green-50">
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
    <section aria-labelledby="home-categories" className="flex flex-col gap-5">
      <SectionHeader id="home-categories" title="Explore por categoria" subtitle="Escolha o que procura e veja quem tem." />
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {categories.state.data.items.map((category) => (
          <li key={category.id}>
            <Link
              to={`/produtos?categoryId=${category.id}`}
              className="group flex h-full items-center gap-3 rounded-2xl border border-stone-200/80 bg-white p-3 shadow-sm transition hover:-translate-y-0.5 hover:border-green-700/40 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-800"
            >
              <span
                aria-hidden="true"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-green-50 text-2xl transition group-hover:scale-110"
              >
                {categoryEmoji(category.icon)}
              </span>
              <span className="text-sm font-semibold leading-tight text-stone-800">{category.name}</span>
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
    <section aria-labelledby="home-demands" className="flex flex-col gap-5">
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
            <div key={i} aria-hidden="true" className="h-44 animate-pulse rounded-2xl bg-stone-200/70" />
          ))}
        </div>
      )}
      {demands.state.status === 'error' && <p className="text-stone-600">Não foi possível carregar as demandas agora.</p>}
      {demands.state.status === 'success' &&
        (demands.state.data.items.length > 0 ? (
          <ul className="grid gap-4 md:grid-cols-3">
            {demands.state.data.items.map((demand) => (
              <DemandCard key={demand.id} demand={demand} />
            ))}
          </ul>
        ) : (
          <p className="rounded-2xl border border-dashed border-stone-300 bg-white p-6 text-center text-stone-600">
            Nenhuma demanda aberta no momento. Volte mais tarde!
          </p>
        ))}
    </section>
  )
}

/** Para visitantes e compradores: convite para publicar uma demanda. */
function DemandInvite({ loggedBuyer }: { loggedBuyer: boolean }) {
  return (
    <section className="relative overflow-hidden rounded-3xl bg-green-950 p-6 text-white sm:p-10">
      <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-10 text-[10rem] leading-none opacity-10">
        📋
      </div>
      <div className="relative max-w-2xl">
        <p className="text-sm font-semibold uppercase tracking-wider text-amber-300">Demanda reversa</p>
        <h2 className="mt-2 text-2xl font-bold sm:text-3xl">Não achou? Diga o que precisa e os produtores vêm até você.</h2>
        <p className="mt-3 text-green-100/90">
          Restaurantes, mercados e famílias publicam quantidade, prazo e preço máximo. Os produtores da região enviam
          ofertas e você escolhe a melhor.
        </p>
        <Link
          to={loggedBuyer ? '/minhas-demandas/nova' : '/cadastro'}
          className="mt-6 inline-flex rounded-full bg-amber-400 px-5 py-3 font-bold text-amber-950 shadow-sm hover:bg-amber-300"
        >
          {loggedBuyer ? 'Publicar uma demanda' : 'Criar conta e publicar'}
        </Link>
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
      <section className="relative -mx-4 -mt-8 flex min-h-[34rem] items-center overflow-hidden bg-green-950 px-4 pb-24 pt-14 text-white sm:mx-0 sm:mt-0 sm:rounded-[2rem] sm:px-10 lg:min-h-[38rem] lg:pb-28">
        {/* Foto decorativa de fundo: o texto ao lado já diz tudo, por isso alt vazio. */}
        <img
          src={heroLarge}
          srcSet={`${heroSmall} 900w, ${heroLarge} 1672w`}
          sizes="(min-width: 1152px) 1152px, 100vw"
          alt=""
          fetchPriority="high"
          decoding="async"
          className="animate-hero-zoom absolute inset-0 h-full w-full object-cover object-[70%_center]"
        />
        {/* Degradês para o texto ficar legível sobre a foto, em qualquer largura. */}
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-green-950/95 via-green-950/75 to-green-950/10" />
        <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-green-950/80 to-transparent" />

        <div className="relative w-full">
          <div className="animate-fade-up max-w-2xl">
            <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-sm font-medium ring-1 ring-white/25 backdrop-blur-md">
              <span aria-hidden="true">🌱</span> Do produtor para quem compra
            </p>
            <h1 className="text-balance text-4xl font-extrabold leading-[1.05] tracking-tight drop-shadow-sm sm:text-5xl lg:text-7xl">
              Comida fresca, <span className="bg-gradient-to-r from-amber-200 to-amber-400 bg-clip-text text-transparent">direto de quem planta.</span>
            </h1>
            <p className="mt-5 max-w-xl text-balance text-lg text-green-50/95 drop-shadow-sm">
              Produtores anunciam o que colheram. Restaurantes, mercados e famílias encontram, conversam e fazem o
              pedido sem intermediário.
            </p>

            <form onSubmit={handleSearch} role="search" className="mt-8 flex max-w-xl gap-2 rounded-2xl bg-white/95 p-2 shadow-2xl shadow-green-950/40 ring-1 ring-white/40 backdrop-blur">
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
                className="min-w-0 flex-1 rounded-xl px-2 text-base text-stone-900 placeholder:text-stone-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-green-700"
              />
              <button type="submit" className="shrink-0 rounded-xl bg-amber-400 px-4 py-3 font-bold text-amber-950 transition hover:bg-amber-300 sm:px-5">
                Buscar
              </button>
            </form>

            <div className="mt-6 flex flex-wrap items-center gap-3 text-sm font-semibold">
              {loggedIn ? (
                <Link
                  to={user.role === 'PRODUCER' ? '/meus-produtos' : '/pedidos'}
                  className="rounded-full bg-white/15 px-4 py-2 ring-1 ring-white/20 hover:bg-white/25"
                >
                  {user.role === 'PRODUCER' ? 'Ir para meus produtos →' : 'Ver meus pedidos →'}
                </Link>
              ) : (
                <>
                  <Link to="/cadastro" className="rounded-full bg-white px-4 py-2 text-green-900 shadow-sm hover:bg-green-50">
                    Criar conta grátis
                  </Link>
                  <Link to="/entrar" className="rounded-full bg-white/15 px-4 py-2 ring-1 ring-white/20 hover:bg-white/25">
                    Já tenho conta
                  </Link>
                </>
              )}
              {total !== null && total > 0 && (
                <span className="font-medium text-green-100/90">
                  {total} {total === 1 ? 'produto publicado' : 'produtos publicados'}
                </span>
              )}
            </div>
          </div>

        </div>
      </section>

      <ul className="relative z-10 -mt-28 grid gap-3 sm:mx-6 sm:grid-cols-3 lg:-mt-32">
        {HIGHLIGHTS.map(([icon, title, text]) => (
          <li key={title} className="flex gap-3 rounded-2xl border border-white/60 bg-white/90 p-4 shadow-xl shadow-green-950/10 backdrop-blur-md">
            <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-2xl">
              {icon}
            </span>
            <span>
              <span className="block font-semibold text-stone-900">{title}</span>
              <span className="text-sm text-stone-600">{text}</span>
            </span>
          </li>
        ))}
      </ul>

      <Categories />

      <section aria-labelledby="home-latest" className="flex flex-col gap-5">
        <SectionHeader
          id="home-latest"
          title="Chegou no catálogo"
          subtitle="Os anúncios mais recentes dos produtores."
          link={{ to: '/produtos', label: 'Ver todos' }}
        />
        {latest.state.status === 'loading' && <ProductGridSkeleton count={4} />}
        {latest.state.status === 'error' && <p className="text-stone-600">Não foi possível carregar os produtos agora.</p>}
        {latest.state.status === 'success' &&
          (latest.state.data.items.length > 0 ? (
            <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {latest.state.data.items.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </ul>
          ) : (
            <p className="rounded-2xl border border-dashed border-stone-300 bg-white p-6 text-center text-stone-600">
              Ainda não há produtos publicados. Que tal ser o primeiro produtor?
            </p>
          ))}
      </section>

      {loggedIn && user.role === 'PRODUCER' ? <OpenDemands /> : <DemandInvite loggedBuyer={loggedIn && user.role === 'BUYER'} />}

      <section aria-labelledby="home-how" className="flex flex-col gap-5">
        <SectionHeader id="home-how" title="Como funciona" subtitle="Poucos passos, do anúncio ao pedido entregue." />
        <div className="grid gap-4 md:grid-cols-2">
          <Steps title="Para quem compra" steps={BUYER_STEPS} tone="amber" />
          <Steps title="Para quem produz" steps={PRODUCER_STEPS} tone="green" />
        </div>
      </section>

      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-amber-100 to-amber-200/70 p-6 sm:p-10">
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-8 -right-4 text-[9rem] leading-none opacity-20">
          ✨
        </div>
        <div className="relative flex flex-col gap-5">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-amber-800">Assistente com IA</p>
            <h2 className="mt-1 text-2xl font-bold text-amber-950 sm:text-3xl">Não sabe por onde começar? Pergunte.</h2>
            <p className="mt-2 max-w-2xl text-amber-900">
              Ele busca nos dados reais da plataforma e só sugere: quem decide é você. Escolha uma pergunta para
              começar.
            </p>
          </div>
          <ul className="flex flex-wrap gap-2">
            {HOME_ASSISTANT_EXAMPLES.map((example) => (
              <li key={example}>
                <Link
                  to={assistantLink(example)}
                  className="inline-flex rounded-full bg-white/80 px-4 py-2 text-sm font-medium text-amber-950 shadow-sm ring-1 ring-amber-300 transition hover:bg-white"
                >
                  “{example}”
                </Link>
              </li>
            ))}
          </ul>
          <Link
            to="/assistente"
            className="self-start rounded-full bg-amber-950 px-5 py-3 font-semibold text-white shadow-sm hover:bg-amber-900"
          >
            Falar com o assistente
          </Link>
        </div>
      </section>
    </div>
  )
}

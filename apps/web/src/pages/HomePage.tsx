import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'

import { ProductCard } from '../components/ProductCard'
import { useAuth } from '../contexts/authContext'
import { useAsync } from '../hooks/useAsync'
import { productService } from '../services/productService'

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

function Steps({ title, steps, tone }: { title: string; steps: readonly (readonly [string, string])[]; tone: 'green' | 'amber' }) {
  const number = tone === 'green' ? 'bg-green-800 text-white' : 'bg-amber-400 text-amber-950'
  return (
    <div className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8">
      <h3 className="text-xl font-bold text-stone-900">{title}</h3>
      <ol className="mt-5 flex flex-col gap-5">
        {steps.map(([name, text], index) => (
          <li key={name} className="flex gap-4">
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

export function HomePage() {
  const { status, user } = useAuth()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const latest = useAsync(() => productService.search({ sort: 'recent', page: 1, pageSize: 4 }), 'home-latest')

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const q = query.trim()
    navigate(q ? `/produtos?q=${encodeURIComponent(q)}` : '/produtos')
  }

  return (
    <div className="flex flex-col gap-16">
      <section className="relative -mx-4 -mt-8 overflow-hidden bg-gradient-to-br from-green-900 via-green-800 to-emerald-700 px-4 py-14 text-white sm:mx-0 sm:mt-0 sm:rounded-3xl sm:px-10 sm:py-20">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-amber-300/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-32 -left-16 h-80 w-80 rounded-full bg-lime-300/20 blur-3xl"
        />
        <div className="relative max-w-2xl">
          <p className="mb-3 inline-block rounded-full bg-white/15 px-3 py-1 text-sm font-medium">
            Do produtor para quem compra
          </p>
          <h1 className="text-balance text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">
            Comida fresca, direto de quem planta.
          </h1>
          <p className="mt-4 text-balance text-lg text-green-50/90">
            Produtores anunciam o que colheram. Restaurantes, mercados e famílias encontram, conversam e
            fazem o pedido sem intermediário.
          </p>

          <form onSubmit={handleSearch} role="search" className="mt-8 flex max-w-xl gap-2 rounded-2xl bg-white p-2 shadow-lg">
            <label htmlFor="home-search" className="sr-only">
              O que você procura?
            </label>
            <input
              id="home-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Alface, ovos caipiras, mel…"
              className="min-w-0 flex-1 rounded-xl px-3 text-base text-stone-900 placeholder:text-stone-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-green-700"
            />
            <button
              type="submit"
              className="rounded-xl bg-amber-400 px-5 py-3 font-bold text-amber-950 hover:bg-amber-300"
            >
              Buscar
            </button>
          </form>

          <div className="mt-6 flex flex-wrap gap-3 text-sm font-semibold">
            {status === 'authenticated' && user ? (
              <Link
                to={user.role === 'PRODUCER' ? '/meus-produtos' : '/pedidos'}
                className="rounded-full bg-white/15 px-4 py-2 hover:bg-white/25"
              >
                {user.role === 'PRODUCER' ? 'Ir para meus produtos →' : 'Ver meus pedidos →'}
              </Link>
            ) : (
              <>
                <Link to="/cadastro" className="rounded-full bg-white px-4 py-2 text-green-900 hover:bg-green-50">
                  Criar conta grátis
                </Link>
                <Link to="/entrar" className="rounded-full bg-white/15 px-4 py-2 hover:bg-white/25">
                  Já tenho conta
                </Link>
              </>
            )}
          </div>
        </div>
      </section>

      <section aria-labelledby="home-latest" className="flex flex-col gap-5">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 id="home-latest" className="text-3xl font-extrabold tracking-tight text-stone-900">
              Chegou no catálogo
            </h2>
            <p className="text-stone-600">Os anúncios mais recentes dos produtores.</p>
          </div>
          <Link to="/produtos" className="shrink-0 font-semibold text-green-800 hover:underline">
            Ver todos →
          </Link>
        </div>
        {latest.state.status === 'loading' && (
          <ul aria-hidden="true" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <li key={i} className="h-72 animate-pulse rounded-2xl bg-stone-200/70" />
            ))}
          </ul>
        )}
        {latest.state.status === 'error' && (
          <p className="text-stone-600">Não foi possível carregar os produtos agora.</p>
        )}
        {latest.state.status === 'success' &&
          (latest.state.data.items.length > 0 ? (
            <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {latest.state.data.items.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </ul>
          ) : (
            <p className="rounded-2xl border border-dashed border-stone-300 p-6 text-center text-stone-600">
              Ainda não há produtos publicados. Que tal ser o primeiro produtor?
            </p>
          ))}
      </section>

      <section aria-labelledby="home-how" className="flex flex-col gap-5">
        <h2 id="home-how" className="text-3xl font-extrabold tracking-tight text-stone-900">
          Como funciona
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          <Steps title="Para quem compra" steps={BUYER_STEPS} tone="amber" />
          <Steps title="Para quem produz" steps={PRODUCER_STEPS} tone="green" />
        </div>
      </section>

      <section className="flex flex-col items-start gap-4 rounded-3xl bg-amber-100 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-10">
        <div>
          <h2 className="text-2xl font-bold text-amber-950">Não sabe por onde começar?</h2>
          <p className="mt-1 max-w-xl text-amber-900">
            Pergunte ao assistente, por exemplo: "tem tomate orgânico perto de Campinas?". Ele busca nos
            dados reais da plataforma e só sugere; quem decide é você.
          </p>
        </div>
        <Link
          to={status === 'authenticated' ? '/assistente' : '/entrar'}
          className="shrink-0 rounded-full bg-amber-950 px-5 py-3 font-semibold text-white hover:bg-amber-900"
        >
          Falar com o assistente
        </Link>
      </section>
    </div>
  )
}

import { Link } from 'react-router'

import { useAuth } from '../contexts/authContext'

export function HomePage() {
  const { status } = useAuth()

  return (
    <section className="flex flex-col items-center gap-6 py-12 text-center">
      <h1 className="text-4xl font-bold text-green-900 sm:text-5xl">RoçaDireta</h1>
      <p className="max-w-xl text-balance text-lg text-stone-700">
        Do produtor para quem compra. Produtores anunciam o que colheram; restaurantes, mercados
        e consumidores publicam o que precisam.
      </p>
      <Link to="/produtos" className="font-semibold text-green-800 underline">
        Ver produtos disponíveis
      </Link>
      {status === 'authenticated' ? (
        <Link
          to="/minha-conta"
          className="rounded-lg bg-green-800 px-5 py-3 font-semibold text-white hover:bg-green-900"
        >
          Ir para minha conta
        </Link>
      ) : (
        <div className="flex flex-col gap-3 sm:flex-row">
          <Link
            to="/cadastro"
            className="rounded-lg bg-green-800 px-5 py-3 font-semibold text-white hover:bg-green-900"
          >
            Criar conta grátis
          </Link>
          <Link
            to="/entrar"
            className="rounded-lg border border-stone-300 bg-white px-5 py-3 font-semibold text-stone-800 hover:bg-stone-100"
          >
            Já tenho conta
          </Link>
        </div>
      )}
    </section>
  )
}

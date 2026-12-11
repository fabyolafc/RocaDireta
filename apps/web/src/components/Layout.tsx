import { Link, NavLink, Outlet } from 'react-router'

import { useAuth } from '../contexts/authContext'
import { useUnreadMessages } from '../hooks/useUnreadMessages'

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-md px-3 py-2 text-sm font-medium ${
    isActive ? 'bg-green-100 text-green-900' : 'text-stone-700 hover:bg-stone-100'
  }`

export function Layout() {
  const { status, user, logout } = useAuth()
  const unread = useUnreadMessages(status === 'authenticated')

  return (
    <div className="flex min-h-svh flex-col">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-4 py-3">
          <Link to="/" className="text-lg font-bold text-green-900">
            RoçaDireta
          </Link>
          <nav aria-label="Principal" className="flex flex-wrap items-center justify-end gap-1">
            <NavLink to="/produtos" className={navLinkClass}>
              Produtos
            </NavLink>
            {status === 'authenticated' && user ? (
              <>
                <NavLink to="/pedidos" className={navLinkClass}>
                  Pedidos
                  {unread > 0 && (
                    <span className="ml-1.5 rounded-full bg-red-600 px-1.5 py-0.5 text-xs font-bold text-white">
                      {unread}
                      <span className="sr-only"> mensagens não lidas</span>
                    </span>
                  )}
                </NavLink>
                <NavLink to="/assistente" className={navLinkClass}>
                  Assistente
                </NavLink>
                {user.role === 'PRODUCER' && (
                  <>
                    <NavLink to="/demandas" className={navLinkClass}>
                      Demandas
                    </NavLink>
                    <NavLink to="/minhas-ofertas" className={navLinkClass}>
                      Minhas ofertas
                    </NavLink>
                    <NavLink to="/meus-produtos" className={navLinkClass}>
                      Meus produtos
                    </NavLink>
                  </>
                )}
                {user.role === 'BUYER' && (
                  <NavLink to="/minhas-demandas" className={navLinkClass}>
                    Minhas demandas
                  </NavLink>
                )}
                <NavLink to="/minha-conta" className={navLinkClass}>
                  Minha conta
                </NavLink>
                <button
                  type="button"
                  onClick={logout}
                  className="rounded-md px-3 py-2 text-sm font-medium text-stone-700 hover:bg-stone-100"
                >
                  Sair
                </button>
              </>
            ) : (
              <>
                <NavLink to="/entrar" className={navLinkClass}>
                  Entrar
                </NavLink>
                <NavLink to="/cadastro" className={navLinkClass}>
                  Criar conta
                </NavLink>
              </>
            )}
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
        <Outlet />
      </main>
    </div>
  )
}

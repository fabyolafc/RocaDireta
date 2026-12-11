import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'

import { useAuth } from '../contexts/authContext'
import { useUnreadMessages, type UnreadCounts } from '../hooks/useUnreadMessages'
import type { User } from '../types/auth'
import { Logo } from './Logo'

interface NavItem {
  to: string
  label: string
  badge?: number
}

/** Links do menu conforme o papel; o servidor continua checando cada acesso. */
function navItems(user: User | null, unread: UnreadCounts): NavItem[] {
  const items: NavItem[] = [{ to: '/produtos', label: 'Produtos' }]
  if (!user) return items
  items.push(
    { to: '/pedidos', label: 'Pedidos', badge: unread.orders },
    { to: '/conversas', label: 'Conversas', badge: unread.conversations },
  )
  if (user.role === 'PRODUCER') {
    items.push(
      { to: '/demandas', label: 'Demandas' },
      { to: '/minhas-ofertas', label: 'Minhas ofertas' },
      { to: '/meus-produtos', label: 'Meus produtos' },
    )
  }
  if (user.role === 'BUYER') items.push({ to: '/minhas-demandas', label: 'Minhas demandas' })
  items.push({ to: '/assistente', label: 'Assistente' })
  return items
}

function Badge({ count }: { count: number }) {
  if (count <= 0) return null
  return (
    <span className="ml-1.5 rounded-full bg-red-600 px-1.5 py-0.5 text-xs font-bold text-white">
      {count}
      <span className="sr-only"> mensagens não lidas</span>
    </span>
  )
}

const desktopLink = ({ isActive }: { isActive: boolean }) =>
  `rounded-full px-3 py-2 text-sm font-medium transition-colors ${
    isActive ? 'bg-green-800 text-white' : 'text-stone-700 hover:bg-green-50 hover:text-green-900'
  }`

const mobileLink = ({ isActive }: { isActive: boolean }) =>
  `flex items-center rounded-xl px-4 py-3 text-base font-medium ${
    isActive ? 'bg-green-800 text-white' : 'text-stone-800 hover:bg-green-50'
  }`

export function Layout() {
  const { status, user, logout } = useAuth()
  const unread = useUnreadMessages(status === 'authenticated')
  const signedIn = status === 'authenticated' && user ? user : null
  const items = navItems(signedIn, unread)
  const { pathname } = useLocation()
  // Guarda em qual página o menu do celular foi aberto: trocar de página o fecha.
  const [menuOpenAt, setMenuOpenAt] = useState<string | null>(null)
  const menuOpen = menuOpenAt === pathname

  useEffect(() => {
    if (!menuOpen) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpenAt(null)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [menuOpen])

  return (
    <div className="flex min-h-svh flex-col">
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2"
      >
        Pular para o conteúdo
      </a>
      <header className="sticky top-0 z-40 border-b border-stone-200/80 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <Link to="/" aria-label="RoçaDireta, página inicial" className="shrink-0 rounded-lg">
            <Logo />
          </Link>

          <nav aria-label="Principal" className="hidden items-center gap-1 lg:flex">
            {items.map((item) => (
              <NavLink key={item.to} to={item.to} className={desktopLink}>
                {item.label}
                <Badge count={item.badge ?? 0} />
              </NavLink>
            ))}
          </nav>

          <div className="hidden items-center gap-2 lg:flex">
            {signedIn ? (
              <>
                <NavLink to="/minha-conta" className={desktopLink}>
                  Minha conta
                </NavLink>
                <button
                  type="button"
                  onClick={logout}
                  className="rounded-full px-3 py-2 text-sm font-medium text-stone-600 hover:bg-stone-100"
                >
                  Sair
                </button>
              </>
            ) : (
              <>
                <NavLink to="/entrar" className={desktopLink}>
                  Entrar
                </NavLink>
                <Link
                  to="/cadastro"
                  className="rounded-full bg-green-800 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-green-900"
                >
                  Criar conta
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMenuOpenAt(menuOpen ? null : pathname)}
            aria-expanded={menuOpen}
            aria-controls="menu-celular"
            className="relative flex h-11 items-center gap-2 rounded-full border border-stone-300 bg-white px-4 text-sm font-semibold text-stone-800 lg:hidden"
          >
            <span aria-hidden="true" className="text-lg leading-none">
              {menuOpen ? '✕' : '☰'}
            </span>
            Menu
            {unread.orders + unread.conversations > 0 && !menuOpen && (
              <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full bg-red-600" aria-hidden="true" />
            )}
          </button>
        </div>

        {menuOpen && (
          <nav
            id="menu-celular"
            aria-label="Menu"
            className="border-t border-stone-200 bg-white px-4 pb-4 pt-2 shadow-lg lg:hidden"
          >
            <ul className="flex flex-col gap-1">
              {items.map((item) => (
                <li key={item.to}>
                  <NavLink to={item.to} className={mobileLink}>
                    {item.label}
                    <Badge count={item.badge ?? 0} />
                  </NavLink>
                </li>
              ))}
              {signedIn ? (
                <>
                  <li>
                    <NavLink to="/minha-conta" className={mobileLink}>
                      Minha conta
                    </NavLink>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpenAt(null)
                        logout()
                      }}
                      className="w-full rounded-xl px-4 py-3 text-left text-base font-medium text-stone-600 hover:bg-stone-100"
                    >
                      Sair
                    </button>
                  </li>
                </>
              ) : (
                <li className="mt-2 grid grid-cols-2 gap-2">
                  <Link
                    to="/entrar"
                    className="rounded-xl border border-stone-300 px-4 py-3 text-center font-semibold text-stone-800"
                  >
                    Entrar
                  </Link>
                  <Link
                    to="/cadastro"
                    className="rounded-xl bg-green-800 px-4 py-3 text-center font-semibold text-white"
                  >
                    Criar conta
                  </Link>
                </li>
              )}
            </ul>
          </nav>
        )}
      </header>

      <main id="conteudo" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <Outlet />
      </main>

      <footer className="border-t border-stone-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-sm text-stone-600 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-1">
            <Logo />
            <p>Do produtor para quem compra.</p>
          </div>
          <nav aria-label="Rodapé" className="flex flex-wrap gap-x-4 gap-y-2">
            <Link to="/produtos" className="hover:text-green-800 hover:underline">
              Produtos
            </Link>
            {!signedIn && (
              <Link to="/cadastro" className="hover:text-green-800 hover:underline">
                Anunciar minha produção
              </Link>
            )}
          </nav>
        </div>
      </footer>
    </div>
  )
}

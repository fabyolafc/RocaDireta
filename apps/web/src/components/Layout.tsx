import { useEffect, useId, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'

import { useAuth } from '../contexts/authContext'
import { useScrollToTopOnNavigate } from '../hooks/useScrollToTopOnNavigate'
import { useUnreadMessages, type UnreadCounts } from '../hooks/useUnreadMessages'
import type { User } from '../types/auth'
import { Logo, LogoMark } from './Logo'
import { UserAvatar } from './UserAvatar'

interface NavItem {
  to: string
  label: string
  badge?: number
}

/** Links do menu conforme o papel; o servidor continua checando cada acesso. */
function navItems(user: User | null, unread: UnreadCounts): NavItem[] {
  const items: NavItem[] = [
    { to: '/', label: 'Início' },
    { to: '/produtos', label: 'Produtos' },
  ]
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
  if (user.role === 'BUYER') {
    items.push({ to: '/minhas-demandas', label: 'Minhas demandas' }, { to: '/favoritos', label: 'Favoritos' })
  }
  // O assistente fica no botão flutuante (AssistantFab), não no menu.
  return items
}

function Badge({ count }: { count: number }) {
  if (count <= 0) return null
  return (
    <span className="ml-1.5 rounded-full bg-red-600 px-1.5 py-0.5 text-xs font-bold text-white">
      {count}
      <span className="sr-only"> {count === 1 ? 'mensagem não lida' : 'mensagens não lidas'}</span>
    </span>
  )
}

const desktopLink = ({ isActive }: { isActive: boolean }) =>
  `relative flex shrink-0 items-center whitespace-nowrap rounded-lg border-2 px-2.5 py-1.5 text-sm font-bold transition ${
    isActive ? 'border-transparent bg-amber-300 text-ink shadow-feira-sm' : 'border-transparent text-stone-700 hover:border-ink/10 hover:bg-white'
  }`

const mobileLink = ({ isActive }: { isActive: boolean }) =>
  `flex items-center rounded-2xl px-4 py-3 text-base font-medium transition ${
    isActive ? 'border border-ink/10 bg-amber-300 font-bold text-ink' : 'border border-transparent text-stone-800 hover:bg-brand-50'
  }`

const ROLE_LABELS: Record<User['role'], string> = {
  PRODUCER: 'Produtor',
  BUYER: 'Comprador',
  ADMIN: 'Administrador',
}

/** Redes da desenvolvedora, exibidas no rodapé. */
const DEVELOPER_LINKS = [
  {
    label: 'LinkedIn',
    href: 'https://www.linkedin.com/in/fabyola-campos',
    icon: (
      <path d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.86 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13zM7.12 20.45H3.56V9h3.56v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0z" />
    ),
  },
  {
    label: 'GitHub',
    href: 'https://github.com/fabyolafc',
    icon: (
      <path d="M12 .3a12 12 0 0 0-3.8 23.38c.6.12.83-.26.83-.57v-2.04c-3.34.73-4.04-1.6-4.04-1.6-.55-1.4-1.34-1.77-1.34-1.77-1.08-.74.09-.73.09-.73 1.2.09 1.83 1.24 1.83 1.24 1.07 1.83 2.8 1.3 3.49 1 .1-.78.42-1.3.76-1.6-2.67-.3-5.47-1.33-5.47-5.93 0-1.31.47-2.38 1.24-3.22-.13-.3-.54-1.52.12-3.18 0 0 1-.32 3.3 1.23a11.5 11.5 0 0 1 6 0c2.28-1.55 3.29-1.23 3.29-1.23.66 1.66.25 2.88.12 3.18.77.84 1.23 1.91 1.23 3.22 0 4.61-2.8 5.63-5.48 5.92.43.37.82 1.1.82 2.22v3.29c0 .32.22.7.83.58A12 12 0 0 0 12 .3z" />
    ),
  },
  {
    label: 'Portfólio',
    href: 'https://fabyola.netlify.app/',
    icon: (
      <path d="M12 0a12 12 0 1 0 0 24 12 12 0 0 0 0-24zm7.93 7h-3.04a18.8 18.8 0 0 0-1.5-4.22A10.03 10.03 0 0 1 19.93 7zM12 2.04c.9 1.27 1.62 2.94 2.07 4.96H9.93C10.38 4.98 11.1 3.3 12 2.04zM2.26 14a10.1 10.1 0 0 1 0-4h3.4a20.6 20.6 0 0 0 0 4h-3.4zm.81 3h3.04c.35 1.56.86 3 1.5 4.22A10.03 10.03 0 0 1 3.07 17zm3.04-10H3.07a10.03 10.03 0 0 1 4.54-4.22C6.97 4 6.46 5.44 6.11 7zM12 21.96c-.9-1.27-1.62-2.94-2.07-4.96h4.14c-.45 2.02-1.17 3.69-2.07 4.96zM14.4 14H9.6a18.4 18.4 0 0 1 0-4h4.8a18.4 18.4 0 0 1 0 4zm.99 7.22c.64-1.22 1.15-2.66 1.5-4.22h3.04a10.03 10.03 0 0 1-4.54 4.22zM18.34 14a20.6 20.6 0 0 0 0-4h3.4a10.1 10.1 0 0 1 0 4h-3.4z" />
    ),
  },
] as const

/**
 * Botão flutuante do assistente de IA, no canto de baixo de todas as páginas
 * (menos na própria página do assistente). Sem login, a rota protegida leva
 * para "Entrar" e volta para o assistente depois.
 */
function AssistantFab() {
  return (
    <Link
      to="/assistente"
      aria-label="Assistente de IA"
      className="group fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-30 flex items-center gap-2 rounded-full border border-ink/10 bg-brand-800 p-1.5 pr-1.5 text-white shadow-feira transition hover:-translate-y-0.5 hover:shadow-feira-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-800 sm:right-6 sm:pr-5"
    >
      <span aria-hidden="true" className="relative flex h-11 w-11 items-center justify-center rounded-full bg-white/15">
        <span className="absolute inset-0 animate-ping rounded-full bg-amber-300/40 [animation-duration:2.5s]" />
        <svg viewBox="0 0 24 24" className="relative h-6 w-6 fill-current">
          <path d="M12 3c4.97 0 9 3.36 9 7.5S16.97 18 12 18c-.9 0-1.77-.1-2.6-.3L5 20l1.2-3.6C4.2 15 3 12.9 3 10.5 3 6.36 7.03 3 12 3z" opacity="0.95" />
          <path fill="#a8421d" d="M12 6.6l.9 2.3 2.3.9-2.3.9-.9 2.3-.9-2.3-2.3-.9 2.3-.9z" />
        </svg>
      </span>
      <span className="hidden text-sm font-bold sm:inline">Assistente</span>
    </Link>
  )
}

/**
 * Botão com a foto e o nome do perfil; ao clicar, mostra "Acessar conta" e
 * "Sair". Fecha com Esc, com clique fora e ao trocar de página (o `key` com a
 * rota recria o componente).
 */
function AccountMenu({ user, onLogout }: { user: User; onLogout: () => void }) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const panelId = useId()

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
        buttonRef.current?.focus()
      }
    }
    const onPointer = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointer)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointer)
    }
  }, [open])

  return (
    <div ref={rootRef} className="relative min-w-0">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={`${user.name}, menu da conta`}
        onClick={() => setOpen((value) => !value)}
        className={`flex w-full max-w-56 items-center gap-2 rounded-full py-1 pl-1 pr-3 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-800 ${
          open ? 'bg-brand-50 text-brand-900 ring-1 ring-brand-200' : 'text-stone-800 hover:bg-stone-100'
        }`}
      >
        <UserAvatar avatarId={user.avatarId} name={user.name} />
        <span className="truncate">{user.name}</span>
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          className={`h-4 w-4 shrink-0 fill-current text-stone-500 transition-transform ${open ? 'rotate-180' : ''}`}
        >
          <path d="M5.3 7.3a1 1 0 0 1 1.4 0L10 10.6l3.3-3.3a1 1 0 1 1 1.4 1.4l-4 4a1 1 0 0 1-1.4 0l-4-4a1 1 0 0 1 0-1.4z" />
        </svg>
      </button>

      {open && (
        <div
          id={panelId}
          className="animate-fade-up absolute right-0 top-full z-50 mt-2 w-64 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xl shadow-stone-900/10"
        >
          <div className="flex items-center gap-3 border-b border-stone-100 bg-cream px-4 py-3">
            <UserAvatar avatarId={user.avatarId} name={user.name} className="size-10 text-base" />
            <span className="min-w-0">
              <span className="block truncate font-semibold text-stone-900">{user.name}</span>
              <span className="block truncate text-xs text-stone-500">{ROLE_LABELS[user.role]}</span>
            </span>
          </div>
          <ul className="p-1.5">
            <li>
              <Link
                to="/minha-conta"
                onClick={() => setOpen(false)}
                className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-stone-800 hover:bg-brand-50 hover:text-brand-900"
              >
                <span aria-hidden="true">👤</span> Acessar conta
              </Link>
            </li>
            <li>
              <button
                type="button"
                onClick={() => {
                  setOpen(false)
                  onLogout()
                }}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-red-700 hover:bg-red-50"
              >
                <span aria-hidden="true">↩</span> Sair
              </button>
            </li>
          </ul>
        </div>
      )}
    </div>
  )
}

/** Ano do rodapé, calculado uma vez ao carregar o site. */
const CURRENT_YEAR = new Date().getFullYear()

export function Layout() {
  const { status, user, logout } = useAuth()
  const unread = useUnreadMessages(status === 'authenticated')
  const signedIn = status === 'authenticated' && user ? user : null
  const items = navItems(signedIn, unread)
  // Com sessão há mais links e o nome da conta: o menu completo só cabe em telas maiores.
  const wideOnly = signedIn ? 'hidden xl:flex' : 'hidden lg:flex'
  const compactOnly = signedIn ? 'xl:hidden' : 'lg:hidden'
  const { pathname } = useLocation()
  const contentRef = useRef<HTMLElement>(null)
  useScrollToTopOnNavigate(contentRef)
  // Guarda em qual página o menu do celular foi aberto: trocar de página o fecha.
  const [menuOpenAt, setMenuOpenAt] = useState<string | null>(null)
  const menuOpen = menuOpenAt === pathname
  // Sombra no cabeçalho só depois de rolar a página.
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    if (!menuOpen) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpenAt(null)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [menuOpen])

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])


  return (
    <div className="flex min-h-svh flex-col">
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2"
      >
        Pular para o conteúdo
      </a>
      <header
        className={`sticky top-0 z-40 border-b border-ink/10 bg-cream transition-shadow ${
          scrolled ? 'shadow-[0_4px_0_rgb(42_29_20_/_0.12)]' : ''
        }`}
      >
        <div aria-hidden="true" className="h-1.5 bg-brand-800" />
        <div
          className={`mx-auto flex items-center justify-between gap-2 px-4 py-3 sm:gap-3 ${signedIn ? 'max-w-7xl' : 'max-w-6xl'}`}
        >
          <Link to="/" aria-label="RoçaDireta, página inicial" className="shrink-0 rounded-lg transition hover:opacity-80">
            <Logo />
          </Link>

          <nav aria-label="Principal" className={`shrink-0 items-center gap-1 ${wideOnly}`}>
            {items.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.to === '/'} className={desktopLink}>
                {item.label}
                <Badge count={item.badge ?? 0} />
              </NavLink>
            ))}
          </nav>

          <div className={`min-w-0 items-center gap-2 ${wideOnly}`}>
            {signedIn ? (
              <>
                <AccountMenu user={signedIn} onLogout={logout} key={pathname} />
              </>
            ) : (
              <>
                <NavLink to="/entrar" className="rounded-lg border border-transparent px-4 py-1.5 text-sm font-bold text-stone-800 transition hover:border-ink/10 hover:bg-white">
                  Entrar
                </NavLink>
                <Link
                  to="/cadastro"
                  className="rounded-lg border border-ink/10 bg-brand-800 px-4 py-1.5 text-sm font-bold text-white shadow-feira-sm transition hover:-translate-y-px hover:bg-brand-900 hover:shadow-feira"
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
            className={`relative flex h-11 items-center gap-2 rounded-lg border border-ink/10 px-3 text-sm font-bold shadow-feira-sm transition sm:px-4 ${compactOnly} ${
              menuOpen ? 'bg-brand-800 text-white' : 'bg-white text-stone-900'
            }`}
          >
            <span aria-hidden="true" className="text-lg leading-none">
              {menuOpen ? '✕' : '☰'}
            </span>
            Menu
            {unread.orders + unread.conversations > 0 && !menuOpen && (
              <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full bg-red-600 ring-2 ring-white" aria-hidden="true" />
            )}
          </button>
        </div>

        {menuOpen && (
          <nav
            id="menu-celular"
            aria-label="Menu"
            className={`animate-fade-up border-t border-ink/10 bg-cream px-4 pb-5 pt-3 ${compactOnly}`}
          >
            {signedIn && (
              <div className="mb-3 flex items-center gap-3 rounded-2xl bg-cream p-3">
                <UserAvatar avatarId={signedIn.avatarId} name={signedIn.name} />
                <span className="min-w-0">
                  <span className="block truncate font-semibold text-stone-900">{signedIn.name}</span>
                  <span className="text-sm text-stone-500">{ROLE_LABELS[signedIn.role]}</span>
                </span>
              </div>
            )}
            <ul className="flex flex-col gap-1">
              {items.map((item) => (
                <li key={item.to}>
                  <NavLink to={item.to} end={item.to === '/'} className={mobileLink}>
                    {item.label}
                    <Badge count={item.badge ?? 0} />
                  </NavLink>
                </li>
              ))}
              {signedIn ? (
                <>
                  <li>
                    <NavLink to="/minha-conta" className={mobileLink}>
                      Acessar conta
                    </NavLink>
                  </li>
                  <li className="mt-2 border-t border-stone-100 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpenAt(null)
                        logout()
                      }}
                      className="w-full rounded-2xl px-4 py-3 text-left text-base font-medium text-red-700 hover:bg-red-50"
                    >
                      Sair
                    </button>
                  </li>
                </>
              ) : (
                <li className="mt-3 grid grid-cols-2 gap-2">
                  <Link
                    to="/entrar"
                    className="rounded-xl border border-ink/10 bg-white px-4 py-3 text-center font-bold text-stone-900"
                  >
                    Entrar
                  </Link>
                  <Link to="/cadastro" className="rounded-xl border border-ink/10 bg-brand-800 px-4 py-3 text-center font-bold text-white shadow-feira-sm">
                    Criar conta
                  </Link>
                </li>
              )}
            </ul>
          </nav>
        )}
      </header>

      <main id="conteudo" ref={contentRef} tabIndex={-1} className="outline-none mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <Outlet />
      </main>

      {!pathname.startsWith('/assistente') && <AssistantFab />}

      <footer className="relative mt-12 overflow-hidden border-t-[6px] border-amber-700 bg-moss-900 text-cream/85">

        <div className="relative mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr]">
          <div className="flex flex-col gap-3">
            <span className="flex items-center gap-2">
              <LogoMark />
              <span className="font-display text-xl text-cream">
                Roça<span className="text-amber-300">Direta</span>
              </span>
            </span>
            <p className="max-w-xs text-sm">
              Do produtor para quem compra. Produtores rurais vendendo direto para restaurantes, mercados e famílias,
              sem intermediário.
            </p>
          </div>

          <nav aria-label="Rodapé" className="flex flex-col gap-3 text-sm">
            <h2 className="text-lg text-amber-300">Explorar</h2>
            <Link to="/produtos" className="w-fit transition hover:text-amber-300">
              Produtos
            </Link>
            <Link to="/assistente" className="w-fit transition hover:text-amber-300">
              Assistente com IA
            </Link>
            {signedIn ? (
              <Link to="/pedidos" className="w-fit transition hover:text-amber-300">
                Meus pedidos
              </Link>
            ) : (
              <Link to="/cadastro" className="w-fit transition hover:text-amber-300">
                Anunciar minha produção
              </Link>
            )}
          </nav>

          <div className="flex flex-col gap-3 text-sm">
            <h2 className="text-lg text-amber-300">Desenvolvido por</h2>
            <p className="font-medium text-cream">Fabyola Campos</p>
            <ul className="flex gap-2">
              {DEVELOPER_LINKS.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${link.label} de Fabyola Campos (abre em nova aba)`}
                    title={link.label}
                    className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white ring-1 ring-white/15 transition hover:-translate-y-0.5 hover:bg-amber-400 hover:text-amber-950"
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4.5 w-4.5 fill-current">
                      {link.icon}
                    </svg>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="relative border-t-2 border-dashed border-cream/20">
          <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-5 text-xs text-cream/70 sm:flex-row sm:items-center sm:justify-between">
            <p>
              © {CURRENT_YEAR} RoçaDireta. ·{' '}
              <Link to="/termos" className="underline-offset-2 hover:text-amber-300 hover:underline">
                Termos de uso
              </Link>{' '}
              ·{' '}
              <Link to="/privacidade" className="underline-offset-2 hover:text-amber-300 hover:underline">
                Privacidade
              </Link>
            </p>
            <p>
              Desenvolvido com <span aria-label="carinho">🧡</span> por{' '}
              <a
                href="https://fabyola.netlify.app/"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-cream underline-offset-2 hover:text-amber-300 hover:underline"
              >
                Fabyola Campos
              </a>
            </p>
          </div>
        </div>
      </footer>
    </div>
  )
}

import { useEffect, useRef, type RefObject } from 'react'
import { useLocation, useNavigationType } from 'react-router'

/**
 * Ao abrir outra página, volta ao topo e leva o foco ao conteúdo (o leitor de
 * tela e o Tab seguem dali). Em "voltar"/"avançar" (POP) não mexe em nada: a
 * posição fica por conta do navegador. Só o caminho conta: mudar filtro na
 * mesma página não rola a tela.
 */
export function useScrollToTopOnNavigate(contentRef: RefObject<HTMLElement | null>) {
  const { pathname } = useLocation()
  const navigationType = useNavigationType()
  const lastPathname = useRef(pathname)

  useEffect(() => {
    if (lastPathname.current === pathname) return
    lastPathname.current = pathname
    if (navigationType === 'POP') return

    window.scrollTo({ top: 0, behavior: 'instant' })
    const content = contentRef.current
    // A página pode já ter focado um campo próprio (ex.: a pergunta do assistente).
    if (content && !content.contains(document.activeElement)) content.focus({ preventScroll: true })
  }, [pathname, navigationType, contentRef])
}

import { useEffect } from 'react'

const SITE_NAME = 'RoçaDireta'
const DEFAULT_TITLE = `${SITE_NAME} — Do produtor para quem compra`

/**
 * Título da aba enquanto a página está aberta. Sem `title` (página inicial ou
 * dado ainda carregando), fica o título padrão do site.
 */
export function usePageTitle(title?: string) {
  useEffect(() => {
    document.title = title ? `${title} | ${SITE_NAME}` : DEFAULT_TITLE
    return () => {
      document.title = DEFAULT_TITLE
    }
  }, [title])
}

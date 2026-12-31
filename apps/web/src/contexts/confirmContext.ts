import { createContext, useContext } from 'react'

export interface ConfirmOptions {
  title: string
  description?: string
  /** Texto do botão que confirma, com a ação ("Excluir mensagem"). */
  confirmLabel: string
  /** 'danger' (padrão) para excluir, cancelar ou recusar. */
  tone?: 'danger' | 'primary'
  /** Mostra um campo de texto opcional, devolvido em `note`. */
  noteLabel?: string
}

/** Resposta de quem confirmou; `note` vem sem espaços sobrando (pode ser ""). */
export interface ConfirmAnswer {
  note: string
}

/** null quando a pessoa desistiu. */
export type Confirm = (options: ConfirmOptions) => Promise<ConfirmAnswer | null>

export const ConfirmContext = createContext<Confirm | null>(null)

/** Pergunta antes de uma ação importante: `if (!(await confirm({ ... }))) return`. */
export function useConfirm(): Confirm {
  const value = useContext(ConfirmContext)
  if (!value) throw new Error('useConfirm precisa estar dentro de <ConfirmProvider>.')
  return value
}

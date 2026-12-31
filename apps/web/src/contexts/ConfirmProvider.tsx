import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router'

import { TextField } from '../components/FormField'
import { Button } from '../components/ui'
import { ConfirmContext, type ConfirmAnswer, type ConfirmOptions } from './confirmContext'

/**
 * Janela de confirmação do site, no lugar do window.confirm. O <dialog> nativo
 * já prende o foco, bloqueia a página atrás e o devolve ao botão de origem.
 * Esc, tocar fora e trocar de página contam como "não".
 */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [options, setOptions] = useState<ConfirmOptions | null>(null)
  const [note, setNote] = useState('')
  const dialogRef = useRef<HTMLDialogElement>(null)
  const resolveRef = useRef<((answer: ConfirmAnswer | null) => void) | null>(null)
  const titleId = useId()
  const descriptionId = useId()
  const { pathname } = useLocation()

  const settle = useCallback((answer: ConfirmAnswer | null) => {
    resolveRef.current?.(answer)
    resolveRef.current = null
    dialogRef.current?.close()
  }, [])

  const confirm = useCallback(
    (next: ConfirmOptions) =>
      new Promise<ConfirmAnswer | null>((resolve) => {
        resolveRef.current?.(null)
        resolveRef.current = resolve
        setNote('')
        setOptions(next)
      }),
    [],
  )

  useEffect(() => {
    const dialog = dialogRef.current
    if (options && dialog && !dialog.open) dialog.showModal()
  }, [options])

  useEffect(() => () => settle(null), [pathname, settle])

  return (
    <ConfirmContext value={confirm}>
      {children}
      <dialog
        ref={dialogRef}
        role="alertdialog"
        aria-labelledby={titleId}
        aria-describedby={options?.description ? descriptionId : undefined}
        onClose={() => {
          settle(null)
          setOptions(null)
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) settle(null)
        }}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-ink/10 bg-white p-0 text-stone-800 shadow-feira-lg backdrop:bg-ink/50 open:animate-fade-up"
      >
        {options && (
          <div className="flex flex-col gap-3 p-6">
            <h2 id={titleId} className="text-xl text-stone-900">
              {options.title}
            </h2>
            {options.description && (
              <p id={descriptionId} className="text-stone-700">
                {options.description}
              </p>
            )}
            {options.noteLabel && (
              <TextField label={options.noteLabel} value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} />
            )}
            <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:justify-end">
              {/* Antes do botão que confirma, para um Enter distraído não confirmar. */}
              <Button type="button" variant="secondary" onClick={() => settle(null)}>
                Voltar
              </Button>
              <Button
                type="button"
                variant={options.tone === 'primary' ? 'primary' : 'danger'}
                onClick={() => settle({ note: note.trim() })}
              >
                {options.confirmLabel}
              </Button>
            </div>
          </div>
        )}
      </dialog>
    </ConfirmContext>
  )
}

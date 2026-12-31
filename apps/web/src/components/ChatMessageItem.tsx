import { useId, useState, type FormEvent, type KeyboardEvent } from 'react'

import { useConfirm } from '../contexts/confirmContext'
import { ApiError } from '../services/httpClient'
import { MESSAGE_MAX_LENGTH, type ChatMessage } from '../types/message'

const time = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'America/Sao_Paulo',
})

const actionClass =
  'min-h-8 rounded px-1.5 text-xs font-semibold text-brand-800 underline focus-visible:outline-2 focus-visible:outline-brand-800 disabled:opacity-60'

/** Uma mensagem do chat; nas próprias, com a conversa aberta, dá para editar e excluir. */
export function ChatMessageItem({
  message,
  canChange,
  onEdit,
  onRemove,
}: {
  message: ChatMessage
  canChange: boolean
  onEdit: (content: string) => Promise<void>
  onRemove: () => Promise<void>
}) {
  const [draft, setDraft] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const inputId = useId()
  const confirm = useConfirm()

  const mine = canChange && message.fromMe && !message.deleted
  const editing = mine && draft !== null

  async function run(action: () => Promise<void>, fallback: string) {
    setBusy(true)
    setError(null)
    try {
      await action()
      setDraft(null)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : fallback)
    } finally {
      setBusy(false)
    }
  }

  function save() {
    const content = draft?.trim()
    if (!content || busy) return
    if (content === message.content) {
      cancel()
      return
    }
    void run(() => onEdit(content), 'Não foi possível editar. Tente de novo.')
  }

  function cancel() {
    setDraft(null)
    setError(null)
  }

  async function remove() {
    const confirmed = await confirm({
      title: 'Excluir mensagem?',
      description: 'Ela será apagada para vocês dois. Essa ação não pode ser desfeita.',
      confirmLabel: 'Excluir',
    })
    if (!confirmed) return
    await run(onRemove, 'Não foi possível excluir. Tente de novo.')
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    save()
  }

  // Enter salva, Shift+Enter quebra a linha e Esc cancela.
  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      save()
    } else if (event.key === 'Escape' && !busy) {
      cancel()
    }
  }

  const bubble = message.deleted
    ? 'border border-stone-200 bg-white italic text-stone-500'
    : message.fromMe
      ? 'rounded-br-sm bg-brand-800 text-white'
      : 'rounded-bl-sm bg-white text-stone-900'

  return (
    <li className={`flex flex-col ${message.fromMe ? 'items-end' : 'items-start'}`}>
      {editing ? (
        <form onSubmit={handleSubmit} className="w-full max-w-[85%]">
          <label htmlFor={inputId} className="sr-only">
            Editar mensagem
          </label>
          <textarea
            id={inputId}
            autoFocus
            rows={3}
            value={draft}
            maxLength={MESSAGE_MAX_LENGTH}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleKeyDown}
            className="w-full resize-none rounded-lg border border-stone-300 bg-white px-3 py-2 text-base focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/30"
          />
          <div className="flex justify-end gap-2">
            <button type="button" className={actionClass} disabled={busy} onClick={cancel}>
              Cancelar
            </button>
            <button type="submit" className={actionClass} disabled={busy || !draft.trim()}>
              {busy ? 'Salvando…' : 'Salvar'}
            </button>
          </div>
        </form>
      ) : (
        <p className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-sm shadow-sm ${bubble}`}>
          {message.content}
        </p>
      )}
      <div className="mt-0.5 flex flex-wrap items-center gap-x-1 text-[11px] text-stone-500">
        <span>
          {time.format(new Date(message.createdAt))}
          {message.editedAt && !message.deleted && ' · editada'}
          {message.fromMe && !message.deleted && (message.readAt ? ' · Lida' : ' · Enviada')}
        </span>
        {mine && !editing && (
          <>
            <button type="button" className={actionClass} disabled={busy} onClick={() => setDraft(message.content)}>
              Editar<span className="sr-only"> mensagem</span>
            </button>
            <button type="button" className={actionClass} disabled={busy} onClick={() => void remove()}>
              Excluir<span className="sr-only"> mensagem</span>
            </button>
          </>
        )}
      </div>
      {error && (
        <p role="alert" className="text-xs text-red-700">
          {error}
        </p>
      )}
    </li>
  )
}

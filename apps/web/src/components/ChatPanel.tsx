import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'

import { usePolling } from '../hooks/usePolling'
import { ApiError } from '../services/httpClient'
import { messageService } from '../services/messageService'
import { MESSAGE_MAX_LENGTH, type ChatMessage, type Conversation } from '../types/message'
import { Alert, Button } from './ui'

const POLL_MS = 4000
const time = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'America/Sao_Paulo',
})

/** De onde o painel lê e para onde envia: chat do pedido ou conversa sobre produto. */
export interface ChatSource {
  /** Identifica a conversa (troca de conversa recomeça o painel). */
  key: string
  load(): Promise<Conversation>
  send(content: string): Promise<{ message: ChatMessage }>
}

export const orderChat = (orderId: string): ChatSource => ({
  key: `pedido:${orderId}`,
  load: () => messageService.list(orderId),
  send: (content) => messageService.send(orderId, content),
})

/** Conversa entre comprador e produtor (no pedido ou antes dele). */
export function ChatPanel({
  source,
  otherLabel,
  hint = 'Combine horário, entrega e detalhes. Só vocês dois veem estas mensagens.',
}: {
  source: ChatSource
  otherLabel: string
  hint?: string
}) {
  const [messages, setMessages] = useState<ChatMessage[] | null>(null)
  const [canSend, setCanSend] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [sendError, setSendError] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const listRef = useRef<HTMLOListElement>(null)
  const inputId = useId()

  usePolling(
    () => {
      source
        .load()
        .then((conversation) => {
          setMessages(conversation.items)
          setCanSend(conversation.canSend)
          setLoadError(null)
        })
        .catch((err: unknown) => {
          setLoadError(err instanceof ApiError ? err.message : 'Não foi possível carregar as mensagens.')
        })
    },
    POLL_MS,
    source.key,
  )

  // Rola para a mensagem mais nova quando chega alguma.
  const count = messages?.length ?? 0
  useEffect(() => {
    const list = listRef.current
    if (list) list.scrollTop = list.scrollHeight
  }, [count])

  async function send() {
    const content = draft.trim()
    if (!content || sending) return
    setSending(true)
    setSendError(null)
    try {
      const { message } = await source.send(content)
      setMessages((current) => [...(current ?? []), message])
      setDraft('')
    } catch (err) {
      setSendError(err instanceof ApiError ? err.message : 'Não foi possível enviar. Tente de novo.')
    } finally {
      setSending(false)
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void send()
  }

  // Enter envia; Shift+Enter quebra a linha.
  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      void send()
    }
  }

  return (
    <section aria-label="Conversa" className="flex flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
      <header className="border-b border-stone-200 px-5 py-3">
        <h2 className="font-bold text-stone-900">Conversa com {otherLabel}</h2>
        <p className="text-xs text-stone-500">{hint}</p>
      </header>

      {loadError && messages === null ? (
        <div className="p-4">
          <Alert tone="error">{loadError}</Alert>
        </div>
      ) : (
        <ol
          ref={listRef}
          aria-live="polite"
          className="flex max-h-96 min-h-40 flex-col gap-2 overflow-y-auto bg-stone-50 px-4 py-4"
        >
          {messages === null && <li className="text-center text-sm text-stone-500">Carregando…</li>}
          {messages?.length === 0 && (
            <li className="m-auto text-center text-sm text-stone-500">Nenhuma mensagem ainda. Diga um oi!</li>
          )}
          {messages?.map((m) => (
            <li key={m.id} className={`flex flex-col ${m.fromMe ? 'items-end' : 'items-start'}`}>
              <p
                className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-sm shadow-sm ${
                  m.fromMe ? 'rounded-br-sm bg-green-800 text-white' : 'rounded-bl-sm bg-white text-stone-900'
                }`}
              >
                {m.content}
              </p>
              <span className="mt-0.5 text-[11px] text-stone-500">
                {time.format(new Date(m.createdAt))}
                {m.fromMe && (m.readAt ? ' · Lida' : ' · Enviada')}
              </span>
            </li>
          ))}
        </ol>
      )}

      {canSend ? (
        <form onSubmit={handleSubmit} className="flex flex-col gap-2 border-t border-stone-200 p-3">
          {sendError && <Alert tone="error">{sendError}</Alert>}
          <label htmlFor={inputId} className="sr-only">
            Sua mensagem
          </label>
          <div className="flex items-end gap-2">
            <textarea
              id={inputId}
              rows={2}
              value={draft}
              maxLength={MESSAGE_MAX_LENGTH}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Escreva uma mensagem…"
              className="min-h-11 flex-1 resize-none rounded-lg border border-stone-300 px-3 py-2 text-base focus:border-green-700 focus:outline-none focus:ring-2 focus:ring-green-700/30"
            />
            <Button type="submit" loading={sending} disabled={!draft.trim()}>
              Enviar
            </Button>
          </div>
        </form>
      ) : (
        <p className="border-t border-stone-200 p-3 text-sm text-stone-600">
          Este pedido foi encerrado. A conversa fica disponível só para leitura.
        </p>
      )}
    </section>
  )
}

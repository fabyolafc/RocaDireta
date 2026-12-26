import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Link, useSearchParams } from 'react-router'

import { LogoMark } from '../components/Logo'
import { ErrorView, LoadingView } from '../components/StateViews'
import { Alert, Button } from '../components/ui'
import { useAuth } from '../contexts/authContext'
import { useAsync } from '../hooks/useAsync'
import { usePageTitle } from '../hooks/usePageTitle'
import { assistantService } from '../services/assistantService'
import { ApiError } from '../services/httpClient'
import { TOOL_LABELS, type AssistantAnswer } from '../types/assistant'
import { ASSISTANT_SUGGESTIONS } from '../utils/assistant'

interface Exchange {
  question: string
  answer: AssistantAnswer
}

export function AssistantPage() {
  usePageTitle('Assistente')
  const { state, reload } = useAsync(() => assistantService.status(), 'assistant-status')

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5">
      <div className="flex items-start gap-4">
        <LogoMark className="h-12 w-12 shrink-0 drop-shadow-sm" />
        <div>
          <h1 className="text-3xl font-extrabold text-stone-900">Assistente</h1>
          <p className="mt-1 text-stone-600">
            Pergunte em linguagem simples. O assistente consulta produtos e demandas publicados e explica a
            compatibilidade. Ele só sugere: publicar, ofertar e aceitar continuam sendo com você.
          </p>
        </div>
      </div>
      {state.status === 'loading' && <LoadingView />}
      {state.status === 'error' && <ErrorView message={state.error.message} onRetry={reload} />}
      {state.status === 'success' && !state.data.disponivel && (
        <Alert tone="info">O assistente de IA ainda não está configurado neste ambiente. O resto do app funciona normalmente.</Alert>
      )}
      {state.status === 'success' && state.data.disponivel && <Conversation />}
    </div>
  )
}

function Conversation() {
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  // Pergunta vinda da página inicial: só preenche o campo, quem envia é a pessoa.
  const [question, setQuestion] = useState(() => (params.get('pergunta') ?? '').slice(0, 1000))
  const [history, setHistory] = useState<Exchange[]>([])
  const [pending, setPending] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const endRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (params.has('pergunta')) {
      const next = new URLSearchParams(params)
      next.delete('pergunta')
      setParams(next, { replace: true })
      inputRef.current?.focus()
    }
  }, [params, setParams])

  useEffect(() => {
    if (history.length > 0 || pending) endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [history.length, pending])

  async function ask(text: string) {
    const trimmed = text.trim()
    if (trimmed.length < 3) {
      setError('Escreva sua pergunta.')
      return
    }
    setPending(trimmed)
    setError(null)
    setQuestion('')
    try {
      const answer = await assistantService.ask(trimmed)
      setHistory((current) => [...current, { question: trimmed, answer }])
    } catch (err) {
      setQuestion(trimmed)
      setError(err instanceof ApiError ? err.message : 'Não foi possível falar com o assistente.')
    } finally {
      setPending(null)
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void ask(question)
  }

  // Enter envia; Shift+Enter quebra a linha.
  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      if (!pending) void ask(question)
    }
  }

  function restart() {
    setHistory([])
    setError(null)
    setQuestion('')
    inputRef.current?.focus()
  }

  const asking = pending !== null
  const suggestions = user ? ASSISTANT_SUGGESTIONS[user.role] : []

  return (
    <>
      {history.length === 0 && !asking && suggestions.length > 0 && (
        <section aria-labelledby="assistant-suggestions" className="rounded-2xl border border-ink/10 bg-white p-5 shadow-feira sm:p-6">
          <h2 id="assistant-suggestions" className="font-semibold text-stone-900">
            Comece por uma destas
          </h2>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {suggestions.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => void ask(s)}
                className="flex items-start gap-2 rounded-2xl border border-stone-200 bg-cream px-4 py-3 text-left text-sm text-stone-800 transition hover:border-brand-700/40 hover:bg-brand-50 focus-visible:outline-2 focus-visible:outline-brand-700"
              >
                <span aria-hidden="true">💬</span>
                {s}
              </button>
            ))}
          </div>
        </section>
      )}

      {history.map((exchange, index) => (
        <AnswerCard key={index} exchange={exchange} />
      ))}

      {pending && (
        <div className="flex flex-col gap-2">
          <p className="max-w-[85%] self-end rounded-2xl rounded-br-md bg-brand-800 px-4 py-2.5 text-white shadow-sm">{pending}</p>
          <div className="flex items-center gap-3" role="status">
            <LogoMark className="h-8 w-8 shrink-0" />
            <span className="flex items-center gap-1 rounded-2xl rounded-bl-md border border-stone-200 bg-white px-4 py-3 shadow-sm">
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  aria-hidden="true"
                  className="h-2 w-2 animate-bounce-dot rounded-full bg-brand-700"
                  style={{ animationDelay: `${i * 0.15}s` }}
                />
              ))}
              <span className="sr-only">Consultando… pode levar alguns segundos.</span>
            </span>
          </div>
        </div>
      )}

      <div ref={endRef} />

      <form
        onSubmit={handleSubmit}
        noValidate
        className="sticky bottom-3 z-10 flex flex-col gap-2 rounded-3xl border border-stone-200 bg-white/95 p-3 shadow-lg shadow-stone-900/5 backdrop-blur sm:p-4"
      >
        <label htmlFor="assistant-question" className="sr-only">
          Sua pergunta
        </label>
        <div className="flex items-end gap-2">
          <textarea
            id="assistant-question"
            ref={inputRef}
            rows={2}
            maxLength={1000}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ex.: tem alguém procurando tomate em Minas?"
            className="min-h-12 w-full resize-none rounded-2xl border border-stone-300 bg-white px-4 py-3 text-base text-stone-900 focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/30"
          />
          <Button type="submit" loading={asking} className="shrink-0">
            Perguntar
          </Button>
        </div>
        {error && <Alert tone="error">{error}</Alert>}
        <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-stone-500">
          <span>Enter envia · Shift+Enter pula linha</span>
          {history.length > 0 && !asking && (
            <button type="button" onClick={restart} className="rounded-full px-2 py-1 font-semibold text-brand-800 hover:bg-brand-50">
              Nova conversa
            </button>
          )}
        </div>
      </form>
    </>
  )
}

function AnswerCard({ exchange }: { exchange: Exchange }) {
  const { question, answer } = exchange
  const tools = answer.ferramentasUsadas.map((t) => TOOL_LABELS[t] ?? t)

  return (
    <section className="flex animate-fade-up flex-col gap-2" aria-label="Pergunta e resposta">
      <p className="max-w-[85%] self-end rounded-2xl rounded-br-md bg-brand-800 px-4 py-2.5 text-white shadow-sm">{question}</p>
      <div className="flex items-start gap-3">
        <LogoMark className="mt-1 h-8 w-8 shrink-0" />
        <div className="min-w-0 flex-1 rounded-2xl rounded-tl-md border border-stone-200 bg-white p-4 shadow-sm">
          <p className="whitespace-pre-line text-stone-900">{answer.resposta}</p>
          {answer.itens.length > 0 && (
            <ul className="mt-4 grid gap-2 sm:grid-cols-2">
              {answer.itens.map((item) => (
                <li key={item.id} className="flex flex-col gap-1 rounded-xl border border-stone-200 bg-cream p-3">
                  <span
                    className={`self-start rounded-full px-2 py-0.5 text-xs font-semibold ${
                      item.tipo === 'DEMANDA' ? 'bg-amber-100 text-amber-900' : 'bg-brand-100 text-brand-900'
                    }`}
                  >
                    <span aria-hidden="true">{item.tipo === 'DEMANDA' ? '📋 ' : '🧺 '}</span>
                    {item.tipo === 'DEMANDA' ? 'Demanda' : 'Produto'}
                  </span>
                  <Link
                    to={item.tipo === 'DEMANDA' ? `/demandas/${item.id}` : `/produtos/${item.id}`}
                    aria-label={`${item.tipo === 'DEMANDA' ? 'Demanda' : 'Produto'}: ${item.titulo}`}
                    className="font-semibold text-brand-800 hover:underline"
                  >
                    {item.titulo} →
                  </Link>
                  <p className="text-sm text-stone-600">{item.motivo}</p>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 border-t border-stone-100 pt-2 text-xs text-stone-500">
            {tools.length > 0 ? `O assistente ${tools.join(', ')}.` : 'Resposta sem consulta ao banco.'} Respostas de IA
            podem errar: confira os detalhes antes de negociar.
          </p>
        </div>
      </div>
    </section>
  )
}

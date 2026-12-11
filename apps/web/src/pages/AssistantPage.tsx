import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'

import { ErrorView, LoadingView } from '../components/StateViews'
import { Alert, Button, Card } from '../components/ui'
import { useAuth } from '../contexts/authContext'
import { useAsync } from '../hooks/useAsync'
import { assistantService } from '../services/assistantService'
import { ApiError } from '../services/httpClient'
import { TOOL_LABELS, type AssistantAnswer } from '../types/assistant'

const SUGGESTIONS = {
  PRODUCER: [
    'Tem comprador procurando o que eu produzo aqui no meu estado?',
    'Qual das demandas abertas combina melhor com os meus produtos?',
  ],
  BUYER: ['Quem está vendendo alface perto de mim?', 'Quais produtos de frutas estão disponíveis no meu estado?'],
  ADMIN: ['Quais demandas estão abertas agora?'],
} as const

interface Exchange {
  question: string
  answer: AssistantAnswer
}

export function AssistantPage() {
  const { state, reload } = useAsync(() => assistantService.status(), 'assistant-status')

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-stone-900">Assistente</h1>
        <p className="text-stone-700">
          Pergunte em linguagem simples. O assistente consulta produtos e demandas publicados e explica a
          compatibilidade. Ele só sugere: publicar, ofertar e aceitar continuam sendo com você.
        </p>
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
  const [question, setQuestion] = useState('')
  const [history, setHistory] = useState<Exchange[]>([])
  const [error, setError] = useState<string | null>(null)
  const [asking, setAsking] = useState(false)

  async function ask(text: string) {
    const trimmed = text.trim()
    if (trimmed.length < 3) {
      setError('Escreva sua pergunta.')
      return
    }
    setAsking(true)
    setError(null)
    try {
      const answer = await assistantService.ask(trimmed)
      setHistory((current) => [...current, { question: trimmed, answer }])
      setQuestion('')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível falar com o assistente.')
    } finally {
      setAsking(false)
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void ask(question)
  }

  return (
    <>
      {history.map((exchange, index) => (
        <AnswerCard key={index} exchange={exchange} />
      ))}

      <Card>
        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3">
          <label htmlFor="assistant-question" className="text-sm font-medium text-stone-800">
            Sua pergunta
          </label>
          <textarea
            id="assistant-question"
            rows={3}
            maxLength={1000}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ex.: tem alguém procurando tomate em Minas?"
            className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-base text-stone-900 focus:border-green-700 focus:outline-none focus:ring-2 focus:ring-green-700/30"
          />
          {error && <Alert tone="error">{error}</Alert>}
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" loading={asking}>
              Perguntar
            </Button>
            {asking && <span className="text-sm text-stone-600">Consultando… pode levar alguns segundos.</span>}
          </div>
          {user && history.length === 0 && (
            <div className="flex flex-col gap-2">
              <p className="text-sm text-stone-600">Sugestões:</p>
              <div className="flex flex-wrap gap-2">
                {SUGGESTIONS[user.role].map((s) => (
                  <button
                    key={s}
                    type="button"
                    disabled={asking}
                    onClick={() => void ask(s)}
                    className="rounded-full border border-stone-300 bg-white px-3 py-1.5 text-left text-sm text-stone-800 hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-green-700"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}
        </form>
      </Card>
    </>
  )
}

function AnswerCard({ exchange }: { exchange: Exchange }) {
  const { question, answer } = exchange
  const tools = answer.ferramentasUsadas.map((t) => TOOL_LABELS[t] ?? t)

  return (
    <section className="flex flex-col gap-2" aria-label="Pergunta e resposta">
      <p className="self-end rounded-2xl bg-green-800 px-4 py-2 text-white">{question}</p>
      <div className="rounded-2xl border border-stone-200 bg-white p-4">
        <p className="whitespace-pre-line text-stone-900">{answer.resposta}</p>
        {answer.itens.length > 0 && (
          <ul className="mt-3 flex flex-col gap-2">
            {answer.itens.map((item) => (
              <li key={item.id} className="rounded-lg bg-stone-50 p-3">
                <Link
                  to={item.tipo === 'DEMANDA' ? `/demandas/${item.id}` : `/produtos/${item.id}`}
                  className="font-semibold text-green-800 underline"
                >
                  {item.tipo === 'DEMANDA' ? 'Demanda' : 'Produto'}: {item.titulo}
                </Link>
                <p className="text-sm text-stone-700">{item.motivo}</p>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-xs text-stone-500">
          {tools.length > 0 ? `O assistente ${tools.join(', ')}.` : 'Resposta sem consulta ao banco.'} Respostas de
          IA podem errar: confira os detalhes antes de negociar.
        </p>
      </div>
    </section>
  )
}

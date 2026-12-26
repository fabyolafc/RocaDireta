import { Link } from 'react-router'

import { Pagination } from '../components/Pagination'
import { ProductPhoto } from '../components/ProductPhoto'
import { EmptyView, ErrorView, LoadingView } from '../components/StateViews'
import { useAuth } from '../contexts/authContext'
import { usePagedList } from '../hooks/usePagedList'
import { usePageTitle } from '../hooks/usePageTitle'
import { conversationService } from '../services/conversationService'
import { otherPartyLabel } from '../types/conversation'

const when = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'America/Sao_Paulo',
})

/** Dúvidas sobre produtos, antes do pedido. */
export function ConversationsPage() {
  usePageTitle('Conversas')
  const { user } = useAuth()
  const { state, reload, goToPage } = usePagedList(conversationService.list, 'conversations')

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-stone-900">Conversas</h1>
        <p className="mt-1 text-stone-600">
          {user?.role === 'PRODUCER'
            ? 'Perguntas de compradores sobre os seus produtos.'
            : 'Suas dúvidas sobre produtos, antes de fazer o pedido.'}
        </p>
      </div>

      {state.status === 'loading' && <LoadingView />}
      {state.status === 'error' && <ErrorView message={state.error.message} onRetry={reload} />}
      {state.status === 'success' && state.data.items.length === 0 && (
        <EmptyView title="Nenhuma conversa ainda.">
          {user?.role === 'PRODUCER' ? (
            'Quando um comprador tirar uma dúvida sobre seus produtos, ela aparece aqui.'
          ) : (
            <>
              Na página de um produto, toque em <strong>Converse com o vendedor</strong>.{' '}
              <Link to="/produtos" className="font-semibold text-brand-800 underline">
                Ver produtos
              </Link>
            </>
          )}
        </EmptyView>
      )}
      {state.status === 'success' && state.data.items.length > 0 && (
        <ul className="flex flex-col gap-3">
          {state.data.items.map((c) => (
            <li key={c.id}>
              <Link
                to={`/conversas/${c.id}`}
                className="flex items-center gap-4 rounded-2xl border border-ink/10 bg-white p-3 shadow-feira transition hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-brand-800"
              >
                <ProductPhoto
                  image={c.product.coverImageId ? { id: c.product.coverImageId } : undefined}
                  name={c.product.name}
                  className="h-16 w-16 shrink-0 rounded-xl text-2xl"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="truncate font-semibold text-stone-900">{c.product.name}</p>
                    {c.lastMessage && (
                      <span className="shrink-0 text-xs text-stone-500">
                        {when.format(new Date(c.lastMessage.createdAt))}
                      </span>
                    )}
                  </div>
                  <p className="truncate text-sm text-stone-600">{otherPartyLabel(c.other)}</p>
                  {c.lastMessage && (
                    <p className={`truncate text-sm ${c.unreadMessages > 0 ? 'font-semibold text-stone-900' : 'text-stone-500'}`}>
                      {c.lastMessage.fromMe ? 'Você: ' : ''}
                      {c.lastMessage.preview}
                    </p>
                  )}
                </div>
                {c.unreadMessages > 0 && (
                  <span className="shrink-0 rounded-full bg-red-600 px-2 py-0.5 text-xs font-bold text-white">
                    {c.unreadMessages}
                    <span className="sr-only"> {c.unreadMessages === 1 ? 'mensagem nova' : 'mensagens novas'}</span>
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
      {state.status === 'success' && <Pagination data={state.data} onChange={goToPage} />}
    </div>
  )
}

import { Link, useParams } from 'react-router'

import { ChatPanel, type ChatSource } from '../components/ChatPanel'
import { ProductPhoto } from '../components/ProductPhoto'
import { ErrorView, LoadingView } from '../components/StateViews'
import { useAsync } from '../hooks/useAsync'
import { usePageTitle } from '../hooks/usePageTitle'
import { conversationService } from '../services/conversationService'
import { otherPartyLabel } from '../types/conversation'

const conversationChat = (id: string): ChatSource => ({
  key: `conversa:${id}`,
  load: () => conversationService.messages(id),
  send: (content) => conversationService.send(id, content),
  edit: (messageId, content) => conversationService.edit(id, messageId, content),
  remove: (messageId) => conversationService.remove(id, messageId),
})

export function ConversationPage() {
  const { id = '' } = useParams()
  const { state, reload } = useAsync(() => conversationService.get(id), id)
  usePageTitle(state.status === 'success' ? `Conversa: ${state.data.conversation.product.name}` : undefined)

  if (state.status === 'loading') return <LoadingView />
  if (state.status === 'error') {
    return state.error.status === 404 || state.error.status === 400 ? (
      <div className="py-8 text-center">
        <h1 className="mb-2 text-2xl text-stone-900">Conversa não encontrada.</h1>
        <Link to="/conversas" className="text-brand-800 underline">
          Ver minhas conversas
        </Link>
      </div>
    ) : (
      <ErrorView message={state.error.message} onRetry={reload} />
    )
  }

  const { conversation } = state.data
  const isBuyer = conversation.myRole === 'BUYER'

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      <Link to="/conversas" className="self-start text-sm font-medium text-brand-800 hover:underline">
        ← Conversas
      </Link>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl border border-ink/10 bg-white p-3 shadow-feira sm:flex-nowrap">
        <ProductPhoto
          image={conversation.product.coverImageId ? { id: conversation.product.coverImageId } : undefined}
          name={conversation.product.name}
          className="h-16 w-16 shrink-0 rounded-xl text-2xl"
        />
        <div className="min-w-0 flex-1">
          <h1 className="break-words text-xl font-bold text-stone-900">{conversation.product.name}</h1>
          <p className="text-sm text-stone-600">{otherPartyLabel(conversation.other)}</p>
        </div>
        <Link
          to={`/produtos/${conversation.product.id}`}
          className="w-full shrink-0 rounded-xl bg-brand-800 px-4 py-2.5 text-center text-sm sm:w-auto font-semibold text-white hover:bg-brand-900"
        >
          {isBuyer ? 'Ver produto e pedir' : 'Ver produto'}
        </Link>
      </div>

      <ChatPanel
        key={conversation.id}
        source={conversationChat(conversation.id)}
        otherLabel={isBuyer ? (conversation.other.farmName ?? conversation.other.firstName) : conversation.other.firstName}
        hint={
          isBuyer
            ? 'Tire suas dúvidas antes de pedir. Telefone e e-mail só aparecem depois que um pedido é aceito.'
            : 'Responda às dúvidas do comprador. Só vocês dois veem estas mensagens.'
        }
      />
    </div>
  )
}

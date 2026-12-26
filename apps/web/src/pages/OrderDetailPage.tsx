import { useState } from 'react'
import { Link, useParams } from 'react-router'

import { ChatPanel, orderChat } from '../components/ChatPanel'
import { ContactCard } from '../components/ContactCard'
import { TextField } from '../components/FormField'
import { OrderReviewPanel } from '../components/OrderReviewPanel'
import { OrderStatusBadge } from '../components/OrderStatusBadge'
import { ErrorView, LoadingView } from '../components/StateViews'
import { Alert, Button, Card } from '../components/ui'
import { useAsync } from '../hooks/useAsync'
import { usePageTitle } from '../hooks/usePageTitle'
import { ApiError } from '../services/httpClient'
import { orderService } from '../services/orderService'
import {
  DELIVERY_LABELS,
  ORDER_ACTION_LABELS,
  ORDER_STATUS_LABELS,
  type OrderDetail,
  type OrderStatus,
} from '../types/order'
import { formatPrice, formatPricePerUnit, formatQuantity } from '../utils/format'

const dateTime = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'short',
  timeStyle: 'short',
  timeZone: 'America/Sao_Paulo',
})

/** Ações que encerram o pedido pedem confirmação. */
const CONFIRM: Partial<Record<OrderStatus, string>> = {
  REJECTED: 'Recusar este pedido? Essa ação não pode ser desfeita.',
  CANCELLED: 'Cancelar este pedido? Essa ação não pode ser desfeita.',
}

export function OrderDetailPage() {
  const { id = '' } = useParams()
  const { state, reload } = useAsync(() => orderService.get(id), id)
  usePageTitle(state.status === 'success' ? `Pedido: ${state.data.order.productName}` : undefined)

  if (state.status === 'loading') return <LoadingView />
  if (state.status === 'error') {
    return state.error.status === 404 || state.error.status === 400 ? (
      <div className="py-8 text-center">
        <h1 className="mb-2 text-2xl text-stone-900">Pedido não encontrado.</h1>
        <Link to="/pedidos" className="text-brand-800 underline">
          Ver meus pedidos
        </Link>
      </div>
    ) : (
      <ErrorView message={state.error.message} onRetry={reload} />
    )
  }
  return <OrderView order={state.data.order} onChange={reload} />
}

function OrderView({ order, onChange }: { order: OrderDetail; onChange: () => void }) {
  const isBuyer = order.myRole === 'BUYER'
  const other = isBuyer ? order.producer : order.buyer

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <Link to="/pedidos" className="text-sm text-brand-800 underline">
        ← Voltar aos pedidos
      </Link>

      <Card>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-brand-800">
              Pedido {order.interestId ? 'de oferta aceita' : 'pelo catálogo'}
            </p>
            <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-stone-900">{order.productName}</h1>
          </div>
          <OrderStatusBadge status={order.status} />
        </div>

        <dl className="mt-6 grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-stone-500">Quantidade</dt>
            <dd className="font-medium text-stone-900">{formatQuantity(order.quantity, order.unit)}</dd>
          </div>
          <div>
            <dt className="text-stone-500">Preço</dt>
            <dd className="font-medium text-stone-900">{formatPricePerUnit(order.unitPrice, order.unit)}</dd>
          </div>
          <div>
            <dt className="text-stone-500">Total</dt>
            <dd className="text-xl font-bold text-stone-900">{formatPrice(order.totalPrice)}</dd>
          </div>
          <div>
            <dt className="text-stone-500">Como receber</dt>
            <dd className="font-medium text-stone-900">{DELIVERY_LABELS[order.deliveryMethod]}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-stone-500">{isBuyer ? 'Produtor' : 'Comprador'}</dt>
            <dd className="font-medium text-stone-900">
              {isBuyer ? (
                <Link to={`/produtores/${other.id}`} className="text-brand-800 underline">
                  {other.farmName ?? other.name}
                </Link>
              ) : (
                other.name
              )}{' '}
              · {other.city}–{other.state}
            </dd>
          </div>
        </dl>

        {order.notes && (
          <p className="mt-4 rounded-lg bg-stone-50 p-3 text-sm text-stone-700">
            <span className="font-medium">Observações do comprador:</span> {order.notes}
          </p>
        )}

        {order.demandId && (
          <Link to={`/demandas/${order.demandId}`} className="mt-4 inline-block text-sm text-brand-800 underline">
            Ver a demanda de origem
          </Link>
        )}
      </Card>

      {order.contact ? (
        <ContactCard contact={order.contact} title={isBuyer ? 'Contato do produtor' : 'Contato do comprador'} />
      ) : (
        order.status === 'PENDING' && (
          <Alert tone="info">
            {isBuyer
              ? 'O contato do produtor aparece quando ele aceitar o pedido.'
              : 'O contato do comprador aparece depois que você aceitar o pedido.'}
          </Alert>
        )
      )}

      <OrderActions order={order} onChange={onChange} />
      {order.status === 'COMPLETED' && (
        <OrderReviewPanel key={order.id} orderId={order.id} otherLabel={isBuyer ? (other.farmName ?? other.name) : other.name} />
      )}
      <ChatPanel
        key={order.id}
        source={orderChat(order.id)}
        otherLabel={isBuyer ? (other.farmName ?? other.name) : other.name}
      />
      <Timeline order={order} />
    </div>
  )
}

function OrderActions({ order, onChange }: { order: OrderDetail; onChange: () => void }) {
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState<OrderStatus | null>(null)
  const [error, setError] = useState<string | null>(null)

  if (order.allowedTransitions.length === 0) return null

  async function change(status: OrderStatus) {
    const question = CONFIRM[status]
    if (question && !window.confirm(question)) return
    setBusy(status)
    setError(null)
    try {
      await orderService.changeStatus(order.id, status, note.trim() || undefined)
      setNote('')
      onChange()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível atualizar o pedido.')
      setBusy(null)
    }
  }

  return (
    <section aria-label="Ações do pedido" className="flex flex-col gap-3 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
      <h2 className="font-bold text-stone-900">O que fazer agora</h2>
      {error && <Alert tone="error">{error}</Alert>}
      <TextField
        label="Recado junto com a mudança (opcional)"
        value={note}
        maxLength={500}
        onChange={(e) => setNote(e.target.value)}
      />
      <div className="flex flex-wrap gap-2">
        {order.allowedTransitions.map((status) => {
          const destructive = status === 'CANCELLED' || status === 'REJECTED'
          return (
            <Button
              key={status}
              variant={destructive ? 'secondary' : 'primary'}
              loading={busy === status}
              disabled={busy !== null}
              onClick={() => void change(status)}
            >
              {ORDER_ACTION_LABELS[status]}
            </Button>
          )
        })}
      </div>
    </section>
  )
}

function Timeline({ order }: { order: OrderDetail }) {
  const who = (actor: 'BUYER' | 'PRODUCER') =>
    actor === order.myRole ? 'Você' : actor === 'BUYER' ? 'Comprador' : 'Produtor'
  return (
    <section aria-label="Histórico do pedido">
      <h2 className="mb-3 font-bold text-stone-900">Histórico</h2>
      <ol className="flex flex-col gap-3 border-l-2 border-brand-200 pl-4">
        {order.events.map((event, index) => (
          <li key={index} className="relative">
            <span className="absolute -left-[1.4rem] top-1.5 h-3 w-3 rounded-full bg-brand-700" aria-hidden />
            <p className="text-sm font-semibold text-stone-900">{ORDER_STATUS_LABELS[event.status]}</p>
            <p className="text-xs text-stone-500">
              {who(event.actor)} · {dateTime.format(new Date(event.createdAt))}
            </p>
            {event.note && <p className="mt-1 text-sm text-stone-700">“{event.note}”</p>}
          </li>
        ))}
      </ol>
    </section>
  )
}

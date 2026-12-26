import { Link } from 'react-router'

import { OrderStatusBadge } from '../components/OrderStatusBadge'
import { EmptyView, ErrorView, LoadingView } from '../components/StateViews'
import { useAuth } from '../contexts/authContext'
import { useAsync } from '../hooks/useAsync'
import { usePageTitle } from '../hooks/usePageTitle'
import { orderService } from '../services/orderService'
import { DELIVERY_LABELS } from '../types/order'
import { formatPrice, formatQuantity } from '../utils/format'

export function OrdersPage() {
  const { user } = useAuth()
  const { state, reload } = useAsync(() => orderService.list(), 'orders')
  const isProducer = user?.role === 'PRODUCER'
  const title = isProducer ? 'Pedidos recebidos' : 'Meus pedidos'
  usePageTitle(title)

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-stone-900">{title}</h1>
        <p className="text-sm text-stone-600">
          {isProducer
            ? 'Aceite, prepare e conclua os pedidos dos seus compradores.'
            : 'Acompanhe seus pedidos e combine a entrega com o produtor.'}
        </p>
      </div>

      {state.status === 'loading' && <LoadingView />}
      {state.status === 'error' && <ErrorView message={state.error.message} onRetry={reload} />}
      {state.status === 'success' &&
        (state.data.items.length === 0 ? (
          <EmptyView title="Nenhum pedido ainda.">
            {isProducer ? (
              'Quando um comprador pedir um dos seus produtos, ele aparece aqui.'
            ) : (
              <Link to="/produtos" className="text-brand-800 underline">
                Ver produtos à venda
              </Link>
            )}
          </EmptyView>
        ) : (
          <ul className="flex flex-col gap-3">
            {state.data.items.map((order) => {
              const other = isProducer ? order.buyer.name : (order.producer.farmName ?? order.producer.name)
              return (
                <li key={order.id}>
                  <Link
                    to={`/pedidos/${order.id}`}
                    className="flex flex-col gap-2 rounded-2xl border border-ink/10 bg-white p-4 shadow-feira transition hover:border-brand-700 hover:shadow sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <p className="font-semibold text-stone-900">
                        {order.productName} · {formatQuantity(order.quantity, order.unit)}
                      </p>
                      <p className="text-sm text-stone-600">
                        {isProducer ? 'Comprador' : 'Produtor'}: {other} · {DELIVERY_LABELS[order.deliveryMethod]}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 sm:flex-col sm:items-end">
                      <div className="flex items-center gap-2">
                        {order.unreadMessages > 0 && (
                          <span className="rounded-full bg-red-600 px-2 py-0.5 text-xs font-bold text-white">
                            {order.unreadMessages} {order.unreadMessages === 1 ? 'mensagem nova' : 'mensagens novas'}
                          </span>
                        )}
                        <OrderStatusBadge status={order.status} />
                      </div>
                      <span className="font-bold text-stone-900">{formatPrice(order.totalPrice)}</span>
                    </div>
                  </Link>
                </li>
              )
            })}
          </ul>
        ))}
    </div>
  )
}

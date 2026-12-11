import { ORDER_STATUS_LABELS, type OrderStatus } from '../types/order'

const STYLES: Record<OrderStatus, string> = {
  PENDING: 'bg-amber-100 text-amber-900',
  ACCEPTED: 'bg-sky-100 text-sky-900',
  READY: 'bg-violet-100 text-violet-900',
  COMPLETED: 'bg-green-100 text-green-900',
  REJECTED: 'bg-stone-200 text-stone-700',
  CANCELLED: 'bg-stone-200 text-stone-700',
}

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${STYLES[status]}`}>
      {ORDER_STATUS_LABELS[status]}
    </span>
  )
}

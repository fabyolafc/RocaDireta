import { Link } from 'react-router'

import { demandStatusLabel, FREQUENCY_LABELS, type Demand } from '../types/demand'
import { formatDate, formatPricePerUnit, formatQuantity } from '../utils/format'

export function DemandCard({ demand, showStatus = false }: { demand: Demand; showStatus?: boolean }) {
  return (
    <li>
      <Link
        to={`/demandas/${demand.id}`}
        className="flex h-full flex-col gap-1.5 rounded-2xl border border-stone-200/80 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md hover:border-green-700 focus-visible:outline-2 focus-visible:outline-green-800"
      >
        <span className="flex flex-wrap items-center gap-2 text-xs font-medium uppercase tracking-wide text-green-800">
          {demand.category?.name ?? 'Sem categoria'}
          {showStatus && (
            <span className="rounded-full bg-stone-100 px-2 py-0.5 normal-case tracking-normal text-stone-700">
              {demandStatusLabel(demand)}
            </span>
          )}
        </span>
        <span className="text-lg font-semibold text-stone-900">{demand.productName}</span>
        <span className="text-stone-800">
          Precisa de <strong>{formatQuantity(demand.quantity, demand.unit)}</strong>
        </span>
        <span className="text-sm text-stone-600">
          {demand.maxPrice
            ? `Paga até ${formatPricePerUnit(demand.maxPrice, demand.unit)}`
            : 'Preço a combinar'}
        </span>
        <span className="text-sm text-stone-600">
          Até {formatDate(demand.neededUntil)} · {FREQUENCY_LABELS[demand.frequency]}
        </span>
        <span className="mt-auto pt-2 text-sm text-stone-600">
          Entrega em {demand.deliveryCity}–{demand.deliveryState} ·{' '}
          {demand.offerCount === 1 ? '1 oferta' : `${demand.offerCount} ofertas`}
        </span>
      </Link>
    </li>
  )
}

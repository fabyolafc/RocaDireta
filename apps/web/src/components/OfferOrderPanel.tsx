import { useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useAsync } from '../hooks/useAsync'
import { ApiError } from '../services/httpClient'
import { orderService } from '../services/orderService'
import { DELIVERY_LABELS, type DeliveryMethod } from '../types/order'
import { SelectField } from './FormField'
import { Alert, Button } from './ui'

/**
 * Na oferta aceita (visão do comprador): cria o pedido com os valores
 * combinados, ou leva ao pedido que já existe.
 */
export function OfferOrderPanel({ interestId }: { interestId: string }) {
  const navigate = useNavigate()
  const { state, reload } = useAsync(() => orderService.byInterest(interestId), interestId)
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>('DELIVERY')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (state.status === 'loading') return null
  if (state.status === 'error') return <Alert tone="error">{state.error.message}</Alert>

  const existing = state.data.items[0]
  if (existing) {
    return (
      <Link
        to={`/pedidos/${existing.id}`}
        className="inline-block rounded-lg bg-green-800 px-4 py-2.5 font-semibold text-white hover:bg-green-900"
      >
        Ver pedido
      </Link>
    )
  }

  async function create() {
    setBusy(true)
    setError(null)
    try {
      const { order } = await orderService.create({ interestId, deliveryMethod })
      navigate(`/pedidos/${order.id}`)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível criar o pedido.')
      setBusy(false)
      reload()
    }
  }

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
      {error && <Alert tone="error">{error}</Alert>}
      <SelectField
        label="Como receber"
        value={deliveryMethod}
        onChange={(e) => {
          const value = e.target.value
          if (value === 'PICKUP' || value === 'DELIVERY') setDeliveryMethod(value)
        }}
      >
        {(['DELIVERY', 'PICKUP'] as const).map((m) => (
          <option key={m} value={m}>
            {DELIVERY_LABELS[m]}
          </option>
        ))}
      </SelectField>
      <Button loading={busy} onClick={() => void create()}>
        Criar pedido
      </Button>
    </div>
  )
}

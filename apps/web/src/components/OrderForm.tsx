import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'

import { ApiError } from '../services/httpClient'
import { orderService } from '../services/orderService'
import { DELIVERY_LABELS, type DeliveryMethod } from '../types/order'
import { UNIT_LABELS, type Product } from '../types/product'
import type { OrderPrefill } from '../utils/buyAgain'
import { formatPrice } from '../utils/format'
import { SelectField, TextField } from './FormField'
import { Alert, Button } from './ui'

/** Estimativa só para exibir; o total oficial é calculado pela API. */
function estimate(quantity: string, price: string): string | null {
  const q = Number(quantity.replace(',', '.'))
  return Number.isFinite(q) && q > 0 ? formatPrice(String(q * Number(price))) : null
}

/** Formulário "Fazer pedido" na página do produto (só para compradores). */
export function OrderForm({ product, prefill }: { product: Product; prefill?: OrderPrefill }) {
  const navigate = useNavigate()
  const methods: DeliveryMethod[] = [
    ...(product.pickupAvailable ? (['PICKUP'] as const) : []),
    ...(product.deliveryAvailable ? (['DELIVERY'] as const) : []),
  ]
  const [quantity, setQuantity] = useState(prefill?.quantity ?? '')
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>(
    // O produtor pode ter deixado de oferecer a forma usada no pedido anterior.
    methods.find((m) => m === prefill?.deliveryMethod) ?? methods[0] ?? 'PICKUP',
  )
  const [notes, setNotes] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    if (!quantity.trim()) {
      setFieldErrors({ quantity: 'Informe a quantidade.' })
      return
    }
    setFieldErrors({})
    setSubmitting(true)
    try {
      const { order } = await orderService.create({
        productId: product.id,
        quantity: quantity.trim(),
        deliveryMethod,
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      })
      navigate(`/pedidos/${order.id}`)
    } catch (err) {
      if (err instanceof ApiError) {
        setFieldErrors(err.fieldErrors())
        setError(err.message)
      } else {
        setError('Não foi possível enviar o pedido. Tente novamente.')
      }
      setSubmitting(false)
    }
  }

  const total = estimate(quantity, product.price)

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      <h2 className="text-lg font-bold text-stone-900">Fazer pedido</h2>
      {prefill && (
        <Alert tone="info">Preenchemos com os dados do pedido anterior. Confira a quantidade e o preço de hoje.</Alert>
      )}
      {error && <Alert tone="error">{error}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label={`Quantidade (em ${UNIT_LABELS[product.unit].many})`}
          inputMode="decimal"
          // Ao comprar de novo, leva direto ao formulário (no celular ele fica bem abaixo).
          autoFocus={prefill !== undefined}
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
          error={fieldErrors.quantity}
        />
        <SelectField
          label="Como receber"
          value={deliveryMethod}
          onChange={(e) => {
            const value = e.target.value
            if (value === 'PICKUP' || value === 'DELIVERY') setDeliveryMethod(value)
          }}
          error={fieldErrors.deliveryMethod}
        >
          {methods.map((m) => (
            <option key={m} value={m}>
              {DELIVERY_LABELS[m]}
            </option>
          ))}
        </SelectField>
      </div>
      <TextField
        label="Observações para o produtor (opcional)"
        value={notes}
        maxLength={1000}
        onChange={(e) => setNotes(e.target.value)}
        error={fieldErrors.notes}
      />
      {total && (
        <p className="text-sm text-stone-600">
          Total estimado: <strong className="text-stone-900">{total}</strong> (o valor final é confirmado no pedido)
        </p>
      )}
      <Button type="submit" loading={submitting}>
        Enviar pedido
      </Button>
    </form>
  )
}

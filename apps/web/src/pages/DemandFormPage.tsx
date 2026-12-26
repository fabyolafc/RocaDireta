import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'

import { SelectField, TextField } from '../components/FormField'
import { Alert, Button, Card } from '../components/ui'
import { useAuth } from '../contexts/authContext'
import { useAsync } from '../hooks/useAsync'
import { usePageTitle } from '../hooks/usePageTitle'
import { ApiError } from '../services/httpClient'
import { demandService } from '../services/demandService'
import { productService } from '../services/productService'
import { BRAZILIAN_STATES } from '../types/auth'
import { FREQUENCIES, FREQUENCY_LABELS, isFrequency, type DemandFrequency } from '../types/demand'
import { isUnit, UNIT_LABELS, UNITS, type Unit } from '../types/product'
import { todayIso } from '../utils/format'

interface FormState {
  productName: string
  categoryId: string
  quantity: string
  unit: Unit
  maxPrice: string
  neededUntil: string
  frequency: DemandFrequency
  deliveryCity: string
  deliveryState: string
  notes: string
}

function validate(form: FormState): Record<string, string> {
  const errors: Record<string, string> = {}
  if (form.productName.trim().length < 2) errors.productName = 'Diga qual produto você precisa.'
  if (!/^\d+([.,]\d{1,3})?$/.test(form.quantity.trim()) || Number(form.quantity.replace(',', '.')) <= 0) {
    errors.quantity = 'Informe a quantidade (maior que zero).'
  }
  if (form.maxPrice.trim() && (!/^\d+([.,]\d{1,2})?$/.test(form.maxPrice.trim()) || Number(form.maxPrice.replace(',', '.')) <= 0)) {
    errors.maxPrice = 'Preço inválido (ex.: 6,00) — ou deixe em branco.'
  }
  if (!form.neededUntil) errors.neededUntil = 'Informe até quando precisa.'
  else if (form.neededUntil < todayIso()) errors.neededUntil = 'A data não pode estar no passado.'
  if (form.deliveryCity.trim().length < 2) errors.deliveryCity = 'Informe a cidade de entrega.'
  if (!form.deliveryState) errors.deliveryState = 'Escolha a UF.'
  return errors
}

export function DemandFormPage() {
  usePageTitle('Nova demanda')
  const { user } = useAuth()
  const navigate = useNavigate()
  const categories = useAsync(() => productService.categories(), 'categories')

  const [form, setForm] = useState<FormState>({
    productName: '',
    categoryId: '',
    quantity: '',
    unit: 'KG',
    maxPrice: '',
    neededUntil: '',
    frequency: 'ONCE',
    // A cidade do cadastro é o palpite inicial; o comprador pode trocar.
    deliveryCity: user?.city ?? '',
    deliveryState: user?.state ?? '',
    notes: '',
  })
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const set = <K extends keyof FormState>(field: K, value: FormState[K]) =>
    setForm((current) => ({ ...current, [field]: value }))

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    const errors = validate(form)
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) return

    setSubmitting(true)
    try {
      const { demand } = await demandService.create({
        productName: form.productName.trim(),
        categoryId: form.categoryId || undefined,
        quantity: form.quantity.trim().replace(',', '.'),
        unit: form.unit,
        maxPrice: form.maxPrice.trim() ? form.maxPrice.trim().replace(',', '.') : undefined,
        neededUntil: form.neededUntil,
        frequency: form.frequency,
        deliveryCity: form.deliveryCity.trim(),
        deliveryState: form.deliveryState,
        notes: form.notes.trim() || undefined,
      })
      navigate(`/demandas/${demand.id}`)
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message)
        setFieldErrors(err.fieldErrors())
      } else {
        setError('Não foi possível publicar. Tente novamente.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-xl">
      <Link to="/minhas-demandas" className="text-sm text-brand-800 underline">
        ← Minhas demandas
      </Link>
      <div className="mt-3">
        <Card>
          <h1 className="mb-1 text-3xl font-extrabold tracking-tight text-stone-900">O que você precisa comprar?</h1>
          <p className="mb-6 text-sm text-stone-600">Produtores da região vão enviar ofertas.</p>

          <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
            {error && <Alert tone="error">{error}</Alert>}

            <TextField
              label="Produto"
              placeholder="Ex.: Tomate italiano"
              value={form.productName}
              onChange={(e) => set('productName', e.target.value)}
              error={fieldErrors.productName}
            />
            <SelectField
              label="Categoria (opcional)"
              value={form.categoryId}
              onChange={(e) => set('categoryId', e.target.value)}
              error={fieldErrors.categoryId}
            >
              <option value="">Não sei / outra</option>
              {categories.state.status === 'success' &&
                categories.state.data.items.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </SelectField>

            <div className="grid grid-cols-2 gap-3">
              <TextField
                label="Quantidade"
                inputMode="decimal"
                placeholder="30"
                value={form.quantity}
                onChange={(e) => set('quantity', e.target.value)}
                error={fieldErrors.quantity}
              />
              <SelectField
                label="Unidade"
                value={form.unit}
                onChange={(e) => isUnit(e.target.value) && set('unit', e.target.value)}
              >
                {UNITS.map((u) => (
                  <option key={u} value={u}>
                    {UNIT_LABELS[u].many}
                  </option>
                ))}
              </SelectField>
            </div>

            <TextField
              label={`Pago até (R$ por ${UNIT_LABELS[form.unit].one}) — opcional`}
              inputMode="decimal"
              placeholder="Deixe em branco para negociar"
              value={form.maxPrice}
              onChange={(e) => set('maxPrice', e.target.value)}
              error={fieldErrors.maxPrice}
            />

            <div className="grid grid-cols-2 gap-3">
              <TextField
                label="Preciso até"
                type="date"
                min={todayIso()}
                value={form.neededUntil}
                onChange={(e) => set('neededUntil', e.target.value)}
                error={fieldErrors.neededUntil}
              />
              <SelectField
                label="Frequência"
                value={form.frequency}
                onChange={(e) => isFrequency(e.target.value) && set('frequency', e.target.value)}
              >
                {FREQUENCIES.map((f) => (
                  <option key={f} value={f}>
                    {FREQUENCY_LABELS[f]}
                  </option>
                ))}
              </SelectField>
            </div>

            <div className="grid grid-cols-[1fr_6rem] gap-3">
              <TextField
                label="Cidade de entrega"
                value={form.deliveryCity}
                onChange={(e) => set('deliveryCity', e.target.value)}
                error={fieldErrors.deliveryCity}
              />
              <SelectField
                label="UF"
                value={form.deliveryState}
                onChange={(e) => set('deliveryState', e.target.value)}
                error={fieldErrors.deliveryState}
              >
                <option value="">—</option>
                {BRAZILIAN_STATES.map((uf) => (
                  <option key={uf} value={uf}>
                    {uf}
                  </option>
                ))}
              </SelectField>
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="notes" className="text-sm font-medium text-stone-800">
                Observações (opcional)
              </label>
              <textarea
                id="notes"
                rows={3}
                maxLength={1000}
                placeholder="Variedade, ponto de maturação, horário de entrega…"
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-base text-stone-900 focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/30"
                value={form.notes}
                onChange={(e) => set('notes', e.target.value)}
              />
            </div>

            <Button type="submit" loading={submitting}>
              Publicar demanda
            </Button>
          </form>
        </Card>
      </div>
    </div>
  )
}

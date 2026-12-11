import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'

import { SelectField, TextField } from '../components/FormField'
import { ProductImagesManager } from '../components/ProductImagesManager'
import { ErrorView, LoadingView } from '../components/StateViews'
import { Alert, Button, Card } from '../components/ui'
import { useAsync } from '../hooks/useAsync'
import { ApiError } from '../services/httpClient'
import { productService } from '../services/productService'
import { isUnit, UNIT_LABELS, UNITS, type Product, type ProductPayload, type Unit } from '../types/product'
import { todayIso } from '../utils/format'

interface FormState {
  name: string
  description: string
  categoryId: string
  quantity: string
  unit: Unit
  price: string
  availableDate: string
  deliveryAvailable: boolean
  pickupAvailable: boolean
}

function emptyForm(): FormState {
  return {
    name: '',
    description: '',
    categoryId: '',
    quantity: '',
    unit: 'KG',
    price: '',
    availableDate: todayIso(),
    deliveryAvailable: false,
    pickupAvailable: true,
  }
}

function fromProduct(p: Product): FormState {
  return {
    name: p.name,
    description: p.description ?? '',
    categoryId: p.category.id,
    quantity: p.quantity.replace('.', ','),
    unit: p.unit,
    price: p.price.replace('.', ','),
    availableDate: p.availableDate,
    deliveryAvailable: p.deliveryAvailable,
    pickupAvailable: p.pickupAvailable,
  }
}

// Retorno rápido no cliente; a API valida tudo de novo.
function validate(form: FormState, isEdit: boolean): Record<string, string> {
  const errors: Record<string, string> = {}
  if (form.name.trim().length < 2) errors.name = 'Informe o nome do produto.'
  if (!form.categoryId) errors.categoryId = 'Escolha uma categoria.'
  if (!/^\d+([.,]\d{1,3})?$/.test(form.quantity.trim())) {
    errors.quantity = 'Informe a quantidade (até 3 casas decimais).'
  } else if (!isEdit && Number(form.quantity.replace(',', '.')) <= 0) {
    errors.quantity = 'A quantidade deve ser maior que zero.'
  }
  if (!/^\d+([.,]\d{1,2})?$/.test(form.price.trim()) || Number(form.price.replace(',', '.')) <= 0) {
    errors.price = 'Informe um preço maior que zero (ex.: 3,50).'
  }
  if (!form.deliveryAvailable && !form.pickupAvailable) {
    errors.pickupAvailable = 'Ofereça entrega, retirada ou as duas.'
  }
  return errors
}

/** Carrega o produto (na edição) e só então monta o formulário já preenchido. */
export function ProductFormPage() {
  const { id } = useParams()
  const existing = useAsync(
    () => (id ? productService.get(id) : Promise.resolve(null)),
    id ?? 'new',
  )

  if (existing.state.status === 'loading') return <LoadingView />
  if (existing.state.status === 'error') {
    return <ErrorView message={existing.state.error.message} onRetry={existing.reload} />
  }

  const product = existing.state.data?.product
  return (
    <ProductForm
      key={product?.id ?? 'new'}
      product={product}
      initial={product ? fromProduct(product) : emptyForm()}
    />
  )
}

/** Estado da navegação logo depois de publicar: convida a adicionar fotos. */
function isJustCreated(state: unknown): boolean {
  return typeof state === 'object' && state !== null && 'created' in state && state.created === true
}

function ProductForm({ product, initial }: { product?: Product; initial: FormState }) {
  const id = product?.id
  const isEdit = Boolean(id)
  const navigate = useNavigate()
  const justCreated = isJustCreated(useLocation().state)
  const [current, setCurrent] = useState(product)
  const categories = useAsync(() => productService.categories(), 'categories')

  const [form, setForm] = useState<FormState>(initial)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const set = <K extends keyof FormState>(field: K, value: FormState[K]) =>
    setForm((current) => ({ ...current, [field]: value }))

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    const errors = validate(form, isEdit)
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) return

    const payload: ProductPayload = {
      name: form.name.trim(),
      description: form.description.trim() || (isEdit ? null : undefined),
      categoryId: form.categoryId,
      quantity: form.quantity.trim().replace(',', '.'),
      unit: form.unit,
      price: form.price.trim().replace(',', '.'),
      availableDate: form.availableDate || undefined,
      deliveryAvailable: form.deliveryAvailable,
      pickupAvailable: form.pickupAvailable,
    }

    setSubmitting(true)
    try {
      if (id) {
        await productService.update(id, payload)
        navigate(`/produtos/${id}`)
      } else {
        // Recém-publicado: segue para a edição, onde as fotos são enviadas.
        const { product: created } = await productService.create(payload)
        navigate(`/meus-produtos/${created.id}/editar`, { state: { created: true } })
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message)
        setFieldErrors(err.fieldErrors())
      } else {
        setError('Não foi possível salvar. Tente novamente.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-xl">
      <Link to="/meus-produtos" className="text-sm text-green-800 underline">
        ← Meus produtos
      </Link>
      <div className="mt-3 flex flex-col gap-4">
        {justCreated && current && (
          <Alert tone="info">
            Produto publicado! Adicione fotos para ele chamar mais atenção no catálogo.{' '}
            <Link to={`/produtos/${current.id}`} className="font-semibold underline">
              Ver como ficou
            </Link>
          </Alert>
        )}
        {current && (
          <Card>
            <ProductImagesManager product={current} onChange={setCurrent} />
          </Card>
        )}
        <Card>
          <h1 className="mb-6 text-2xl font-bold text-stone-900">
            {isEdit ? 'Editar produto' : 'Novo produto'}
          </h1>

          <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
            {error && <Alert tone="error">{error}</Alert>}

            <TextField
              label="Nome do produto"
              placeholder="Ex.: Alface crespa"
              value={form.name}
              onChange={(e) => set('name', e.target.value)}
              error={fieldErrors.name}
            />

            <SelectField
              label="Categoria"
              value={form.categoryId}
              onChange={(e) => set('categoryId', e.target.value)}
              error={fieldErrors.categoryId}
            >
              <option value="">Escolha…</option>
              {categories.state.status === 'success' &&
                categories.state.data.items.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </SelectField>

            <div className="grid grid-cols-2 gap-3">
              <TextField
                label="Preço (R$)"
                inputMode="decimal"
                placeholder="3,50"
                value={form.price}
                onChange={(e) => set('price', e.target.value)}
                error={fieldErrors.price}
              />
              <SelectField
                label="Por"
                value={form.unit}
                onChange={(e) => isUnit(e.target.value) && set('unit', e.target.value)}
                error={fieldErrors.unit}
              >
                {UNITS.map((u) => (
                  <option key={u} value={u}>
                    {UNIT_LABELS[u].one}
                  </option>
                ))}
              </SelectField>
            </div>

            <TextField
              label={`Quantidade disponível (em ${UNIT_LABELS[form.unit].many})`}
              inputMode="decimal"
              placeholder="50"
              hint={isEdit ? 'Use 0 quando esgotar: o produto sai do catálogo.' : undefined}
              value={form.quantity}
              onChange={(e) => set('quantity', e.target.value)}
              error={fieldErrors.quantity}
            />

            <TextField
              label="Disponível a partir de"
              type="date"
              value={form.availableDate}
              onChange={(e) => set('availableDate', e.target.value)}
              error={fieldErrors.availableDate}
            />

            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1 text-sm font-medium text-stone-800">Como o comprador recebe</legend>
              <label className="flex items-center gap-2 text-stone-800">
                <input
                  type="checkbox"
                  className="size-4 accent-green-800"
                  checked={form.pickupAvailable}
                  onChange={(e) => set('pickupAvailable', e.target.checked)}
                />
                Retirada no local
              </label>
              <label className="flex items-center gap-2 text-stone-800">
                <input
                  type="checkbox"
                  className="size-4 accent-green-800"
                  checked={form.deliveryAvailable}
                  onChange={(e) => set('deliveryAvailable', e.target.checked)}
                />
                Entrega
              </label>
              {fieldErrors.pickupAvailable && (
                <p className="text-sm text-red-700">{fieldErrors.pickupAvailable}</p>
              )}
            </fieldset>

            <div className="flex flex-col gap-1">
              <label htmlFor="description" className="text-sm font-medium text-stone-800">
                Descrição (opcional)
              </label>
              <textarea
                id="description"
                rows={4}
                maxLength={2000}
                placeholder="Como foi produzido, variedade, validade…"
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-base text-stone-900 focus:border-green-700 focus:outline-none focus:ring-2 focus:ring-green-700/30"
                value={form.description}
                onChange={(e) => set('description', e.target.value)}
              />
              {fieldErrors.description && (
                <p className="text-sm text-red-700">{fieldErrors.description}</p>
              )}
            </div>

            <Button type="submit" loading={submitting}>
              {isEdit ? 'Salvar alterações' : 'Publicar produto'}
            </Button>
          </form>
        </Card>
      </div>
    </div>
  )
}

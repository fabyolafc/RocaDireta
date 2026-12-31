import { useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router'

import { ContactCard } from '../components/ContactCard'
import { OfferOrderPanel } from '../components/OfferOrderPanel'
import { SelectField, TextField } from '../components/FormField'
import { EmptyView, ErrorView, LoadingView } from '../components/StateViews'
import { Alert, Button, Card } from '../components/ui'
import { useAuth } from '../contexts/authContext'
import { useConfirm } from '../contexts/confirmContext'
import { useAsync } from '../hooks/useAsync'
import { usePageTitle } from '../hooks/usePageTitle'
import { ApiError } from '../services/httpClient'
import { demandService } from '../services/demandService'
import { productService } from '../services/productService'
import {
  demandStatusLabel,
  FREQUENCY_LABELS,
  INTEREST_STATUS_LABELS,
  type Demand,
  type DemandDetail,
  type Interest,
} from '../types/demand'
import { UNIT_LABELS } from '../types/product'
import { formatDate, formatPrice, formatPricePerUnit, formatQuantity } from '../utils/format'

const errorMessage = (err: unknown, fallback: string) => (err instanceof ApiError ? err.message : fallback)

/** Só para EXIBIR um aviso: a regra de preço não é aplicada no frontend. */
const isAboveMax = (price: string, maxPrice: string | null) => maxPrice !== null && Number(price) > Number(maxPrice)

export function DemandDetailPage() {
  const { id = '' } = useParams()
  const { state, reload } = useAsync(() => demandService.get(id), id)
  usePageTitle(state.status === 'success' ? `Demanda: ${state.data.demand.productName}` : undefined)

  if (state.status === 'loading') return <LoadingView />
  if (state.status === 'error') {
    return state.error.status === 404 || state.error.status === 400 ? (
      <div className="py-8 text-center">
        <h1 className="mb-2 text-2xl text-stone-900">Demanda não encontrada ou já encerrada.</h1>
        <Link to="/demandas" className="text-brand-800 underline">
          Ver outras demandas
        </Link>
      </div>
    ) : (
      <ErrorView message={state.error.message} onRetry={reload} />
    )
  }

  return <DemandDetailView detail={state.data} onChange={reload} />
}

function DemandDetailView({ detail, onChange }: { detail: DemandDetail; onChange: () => void }) {
  const { user } = useAuth()
  const { demand, isOwner, myInterest, interests } = detail
  const accepting = demand.status === 'OPEN' && !demand.expired

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      <Link to={isOwner ? '/minhas-demandas' : '/demandas'} className="text-sm text-brand-800 underline">
        ← {isOwner ? 'Minhas demandas' : 'Demandas'}
      </Link>

      <DemandSummary demand={demand} />

      {isOwner && <OwnerActions demand={demand} accepting={accepting} onChange={onChange} />}
      {isOwner && interests && (
        <OffersList demand={demand} interests={interests} accepting={accepting} onChange={onChange} />
      )}

      {user?.role === 'PRODUCER' && !isOwner && (
        <ProducerPanel demand={demand} myInterest={myInterest} accepting={accepting} onChange={onChange} />
      )}
    </div>
  )
}

function DemandSummary({ demand }: { demand: Demand }) {
  return (
    <Card>
      <div className="flex flex-wrap items-center gap-2 text-xs font-medium uppercase tracking-wide text-brand-800">
        {demand.category?.name ?? 'Sem categoria'}
        <span className="rounded-full bg-stone-100 px-2 py-0.5 normal-case tracking-normal text-stone-700">
          {demandStatusLabel(demand)}
        </span>
      </div>
      <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-stone-900">{demand.productName}</h1>
      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-stone-500">Quantidade</dt>
          <dd className="font-medium text-stone-900">{formatQuantity(demand.quantity, demand.unit)}</dd>
        </div>
        <div>
          <dt className="text-stone-500">Preço máximo</dt>
          <dd className="font-medium text-stone-900">
            {demand.maxPrice ? formatPricePerUnit(demand.maxPrice, demand.unit) : 'A combinar'}
          </dd>
        </div>
        <div>
          <dt className="text-stone-500">Precisa até</dt>
          <dd className="font-medium text-stone-900">
            {formatDate(demand.neededUntil)} · {FREQUENCY_LABELS[demand.frequency]}
          </dd>
        </div>
        <div>
          <dt className="text-stone-500">Entrega em</dt>
          <dd className="font-medium text-stone-900">
            {demand.deliveryCity}–{demand.deliveryState}
          </dd>
        </div>
      </dl>
      {demand.notes && <p className="mt-4 whitespace-pre-line text-stone-700">{demand.notes}</p>}
    </Card>
  )
}

function OwnerActions({ demand, accepting, onChange }: { demand: Demand; accepting: boolean; onChange: () => void }) {
  const confirm = useConfirm()
  const [busy, setBusy] = useState<'close' | 'cancel' | null>(null)
  const [error, setError] = useState<string | null>(null)

  if (demand.status !== 'OPEN') return null

  async function run(action: 'close' | 'cancel') {
    const confirmed = await confirm({
      title: action === 'close' ? 'Encerrar sem escolher uma oferta?' : 'Cancelar esta demanda?',
      description: 'As ofertas pendentes serão recusadas.',
      confirmLabel: action === 'close' ? 'Encerrar demanda' : 'Cancelar demanda',
    })
    if (!confirmed) return
    setBusy(action)
    setError(null)
    try {
      await (action === 'close' ? demandService.close(demand.id) : demandService.cancel(demand.id))
      onChange()
    } catch (err) {
      setError(errorMessage(err, 'Não foi possível alterar a demanda.'))
      setBusy(null)
    }
  }

  return (
    <div className="flex flex-col gap-2">
      {error && <Alert tone="error">{error}</Alert>}
      {!accepting && (
        <Alert tone="info">O prazo desta demanda terminou: ela não recebe nem aceita novas ofertas.</Alert>
      )}
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" loading={busy === 'close'} disabled={busy !== null} onClick={() => run('close')}>
          Encerrar sem escolher
        </Button>
        <Button variant="secondary" loading={busy === 'cancel'} disabled={busy !== null} onClick={() => run('cancel')}>
          Cancelar demanda
        </Button>
      </div>
    </div>
  )
}

function OffersList({
  demand,
  interests,
  accepting,
  onChange,
}: {
  demand: Demand
  interests: Interest[]
  accepting: boolean
  onChange: () => void
}) {
  const confirm = useConfirm()
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function decide(offer: Interest, decision: 'accept' | 'reject') {
    const name = offer.producer.farmName ?? 'este produtor'
    const confirmed = await confirm(
      decision === 'accept'
        ? {
            title: `Aceitar a oferta de ${name}?`,
            description: `${formatQuantity(offer.quantityOffered, demand.unit)} por ${formatPricePerUnit(offer.priceOffered, demand.unit)}. A demanda será encerrada, as outras ofertas recusadas e vocês verão o contato um do outro.`,
            confirmLabel: 'Aceitar oferta',
            tone: 'primary',
          }
        : { title: `Recusar a oferta de ${name}?`, confirmLabel: 'Recusar oferta' },
    )
    if (!confirmed) return

    setBusyId(offer.id)
    setError(null)
    try {
      await (decision === 'accept' ? demandService.acceptOffer(offer) : demandService.rejectOffer(offer.id))
      onChange()
    } catch (err) {
      setError(errorMessage(err, 'Não foi possível registrar sua decisão.'))
      setBusyId(null)
      // 409: a oferta mudou; recarrega para o comprador ver os valores novos.
      if (err instanceof ApiError && err.status === 409) onChange()
    }
  }

  return (
    <section aria-labelledby="offers-title" className="flex flex-col gap-3">
      <h2 id="offers-title" className="text-lg font-semibold text-stone-900">
        Ofertas recebidas ({interests.length})
      </h2>
      {error && <Alert tone="error">{error}</Alert>}
      {interests.length === 0 ? (
        <EmptyView title="Nenhuma oferta ainda.">Produtores da região podem ver sua demanda e enviar ofertas.</EmptyView>
      ) : (
        <ul className="flex flex-col gap-3">
          {interests.map((offer) => (
            <li key={offer.id} className="rounded-2xl border border-ink/10 bg-white p-4 shadow-feira">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-stone-900">
                    {offer.producer.farmName ?? 'Produtor'}{' '}
                    <span className="font-normal text-stone-600">
                      · {offer.producer.city}–{offer.producer.state}
                    </span>
                  </p>
                  <p className="text-stone-800">
                    {formatQuantity(offer.quantityOffered, demand.unit)} por{' '}
                    <strong>{formatPricePerUnit(offer.priceOffered, demand.unit)}</strong>
                  </p>
                  {isAboveMax(offer.priceOffered, demand.maxPrice) && (
                    <p className="text-sm text-amber-800">Acima do seu preço máximo.</p>
                  )}
                  {offer.product && <p className="text-sm text-stone-600">Produto: {offer.product.name}</p>}
                  {offer.message && <p className="mt-1 whitespace-pre-line text-sm text-stone-700">“{offer.message}”</p>}
                </div>
                <span className="rounded-full bg-stone-100 px-2 py-0.5 text-xs font-medium text-stone-700">
                  {INTEREST_STATUS_LABELS[offer.status]}
                </span>
              </div>

              {offer.status === 'PENDING' && accepting && (
                <div className="mt-3 flex gap-2">
                  <Button loading={busyId === offer.id} disabled={busyId !== null} onClick={() => decide(offer, 'accept')}>
                    Aceitar
                  </Button>
                  <Button variant="secondary" disabled={busyId !== null} onClick={() => decide(offer, 'reject')}>
                    Recusar
                  </Button>
                </div>
              )}
              {offer.contact && (
                <div className="mt-3">
                  <ContactCard contact={offer.contact} title="Contato do produtor" />
                  {offer.status === 'ACCEPTED' && (
                    <div className="mt-3">
                      <OfferOrderPanel interestId={offer.id} />
                    </div>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function ProducerPanel({
  demand,
  myInterest,
  accepting,
  onChange,
}: {
  demand: Demand
  myInterest: Interest | null
  accepting: boolean
  onChange: () => void
}) {
  const confirm = useConfirm()
  const [editing, setEditing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const canOffer = accepting && (!myInterest || myInterest.status === 'WITHDRAWN')

  async function withdraw() {
    if (!myInterest) return
    const confirmed = await confirm({
      title: 'Retirar sua oferta?',
      description: 'Você poderá enviar outra enquanto a demanda estiver aberta.',
      confirmLabel: 'Retirar oferta',
    })
    if (!confirmed) return
    setBusy(true)
    setError(null)
    try {
      await demandService.withdrawOffer(myInterest.id)
      onChange()
    } catch (err) {
      setError(errorMessage(err, 'Não foi possível retirar a oferta.'))
      setBusy(false)
    }
  }

  if (canOffer) {
    return (
      <OfferForm demand={demand} onDone={onChange} title={myInterest ? 'Enviar nova oferta' : 'Enviar oferta'} />
    )
  }

  if (!myInterest) {
    return <Alert tone="info">Esta demanda não está recebendo ofertas.</Alert>
  }

  return (
    <Card>
      <h2 className="mb-2 text-lg font-semibold text-stone-900">Sua oferta</h2>
      {error && <Alert tone="error">{error}</Alert>}
      {editing ? (
        <OfferForm demand={demand} existing={myInterest} onDone={onChange} onCancel={() => setEditing(false)} />
      ) : (
        <>
          <p className="text-stone-800">
            {formatQuantity(myInterest.quantityOffered, demand.unit)} por{' '}
            <strong>{formatPricePerUnit(myInterest.priceOffered, demand.unit)}</strong>
          </p>
          <p className="mt-1 text-sm">
            Status: <strong>{INTEREST_STATUS_LABELS[myInterest.status]}</strong>
          </p>
          {myInterest.status === 'ACCEPTED' && myInterest.contact && (
            <div className="mt-3">
              <ContactCard contact={myInterest.contact} title="Sua oferta foi aceita! Combine a entrega com:" />
            </div>
          )}
          {myInterest.status === 'PENDING' && accepting && (
            <div className="mt-3 flex gap-2">
              <Button variant="secondary" onClick={() => setEditing(true)} disabled={busy}>
                Editar oferta
              </Button>
              <Button variant="secondary" onClick={withdraw} loading={busy}>
                Retirar oferta
              </Button>
            </div>
          )}
        </>
      )}
    </Card>
  )
}

function OfferForm({
  demand,
  existing,
  title = 'Editar oferta',
  onDone,
  onCancel,
}: {
  demand: Demand
  existing?: Interest
  title?: string
  onDone: () => void
  onCancel?: () => void
}) {
  const isEdit = existing !== undefined && existing.status === 'PENDING'
  const myProducts = useAsync(() => (isEdit ? Promise.resolve([]) : productService.mineActive()), isEdit ? 'none' : 'mine')

  const [quantity, setQuantity] = useState((existing?.quantityOffered ?? demand.quantity).replace('.', ','))
  const [price, setPrice] = useState((existing?.priceOffered ?? demand.maxPrice ?? '').replace('.', ','))
  const [message, setMessage] = useState(existing?.message ?? '')
  const [productId, setProductId] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const unitLabel = UNIT_LABELS[demand.unit]

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    const errors: Record<string, string> = {}
    if (!/^\d+([.,]\d{1,3})?$/.test(quantity.trim()) || Number(quantity.replace(',', '.')) <= 0) {
      errors.quantityOffered = 'Informe a quantidade.'
    }
    if (!/^\d+([.,]\d{1,2})?$/.test(price.trim()) || Number(price.replace(',', '.')) <= 0) {
      errors.priceOffered = 'Informe o preço (ex.: 5,50).'
    }
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) return

    const values = {
      quantityOffered: quantity.trim().replace(',', '.'),
      priceOffered: price.trim().replace(',', '.'),
    }
    setSubmitting(true)
    try {
      if (isEdit) {
        await demandService.editOffer(existing.id, { ...values, message: message.trim() || null })
      } else {
        await demandService.offer(demand.id, {
          ...values,
          message: message.trim() || undefined,
          productId: productId || undefined,
        })
      }
      onDone()
    } catch (err) {
      setError(errorMessage(err, 'Não foi possível enviar a oferta.'))
      if (err instanceof ApiError) setFieldErrors(err.fieldErrors())
      setSubmitting(false)
    }
  }

  const activeProducts = myProducts.state.status === 'success' ? myProducts.state.data : []

  return (
    <Card>
      <h2 className="mb-4 text-lg font-semibold text-stone-900">{title}</h2>
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        {error && <Alert tone="error">{error}</Alert>}
        <div className="grid grid-cols-2 gap-3">
          <TextField
            label={`Quantidade (${unitLabel.many})`}
            inputMode="decimal"
            hint={`Pedido: ${formatQuantity(demand.quantity, demand.unit)}`}
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            error={fieldErrors.quantityOffered}
          />
          <TextField
            label={`Preço por ${unitLabel.one} (R$)`}
            inputMode="decimal"
            hint={demand.maxPrice ? `Máximo do comprador: ${formatPrice(demand.maxPrice)}` : undefined}
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            error={fieldErrors.priceOffered}
          />
        </div>
        {isAboveMax(price.replace(',', '.'), demand.maxPrice) && (
          <Alert tone="info">Seu preço está acima do máximo informado pelo comprador. Você pode enviar mesmo assim.</Alert>
        )}
        {!isEdit && activeProducts.length > 0 && (
          <SelectField label="Produto do seu catálogo (opcional)" value={productId} onChange={(e) => setProductId(e.target.value)} error={fieldErrors.productId}>
            <option value="">Nenhum</option>
            {activeProducts.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </SelectField>
        )}
        <div className="flex flex-col gap-1">
          <label htmlFor="offer-message" className="text-sm font-medium text-stone-800">
            Mensagem ao comprador (opcional)
          </label>
          <textarea
            id="offer-message"
            rows={3}
            maxLength={1000}
            placeholder="Quando consegue entregar, variedade, condições…"
            className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-base text-stone-900 focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/30"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
        </div>
        <div className="flex gap-2">
          <Button type="submit" loading={submitting}>
            {isEdit ? 'Salvar oferta' : 'Enviar oferta'}
          </Button>
          {onCancel && (
            <Button type="button" variant="secondary" onClick={onCancel} disabled={submitting}>
              Cancelar
            </Button>
          )}
        </div>
      </form>
    </Card>
  )
}

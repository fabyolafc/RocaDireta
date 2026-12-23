import { useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useAuth } from '../contexts/authContext'
import { conversationService } from '../services/conversationService'
import { ApiError } from '../services/httpClient'
import type { Product } from '../types/product'
import { Alert, Button, Card } from './ui'
import { UserAvatar } from './UserAvatar'

const sinceFormat = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'America/Sao_Paulo' })

/** Quem vende, com o mínimo público, e o caminho para tirar dúvida antes de pedir. */
export function ProducerCard({ product }: { product: Product }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [opening, setOpening] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { producer } = product
  const isOwner = user?.id === producer.id

  async function askProducer() {
    setError(null)
    setOpening(true)
    try {
      const { conversation } = await conversationService.open(product.id)
      navigate(`/conversas/${conversation.id}`)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível abrir a conversa. Tente novamente.')
      setOpening(false)
    }
  }

  return (
    <section aria-labelledby="sobre-produtor">
    <Card>
      <h2 id="sobre-produtor" className="text-lg font-semibold text-stone-900">Sobre o produtor</h2>
      <div className="mt-3 flex items-center gap-3">
        <UserAvatar avatarId={producer.avatarId} name={producer.firstName} className="size-14 text-xl" />
        <div className="min-w-0">
          <p className="font-semibold text-stone-900">
            {producer.firstName}
            {producer.farmName && <span className="font-normal text-stone-600"> · {producer.farmName}</span>}
          </p>
          {producer.slogan && <p className="text-sm italic text-brand-800">“{producer.slogan}”</p>}
          <p className="text-sm text-stone-600">
            {producer.city}–{producer.state} · no RoçaDireta desde {sinceFormat.format(new Date(producer.memberSince))}
          </p>
        </div>
      </div>
      {producer.productionType && (
        <p className="mt-3 inline-block rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-900">
          Produção: {producer.productionType}
        </p>
      )}
      {producer.about && <p className="mt-3 whitespace-pre-line text-sm text-stone-700">{producer.about}</p>}
      <Link to={`/produtores/${producer.id}`} className="mt-3 inline-block text-sm font-semibold text-brand-800 underline">
        Ver perfil, avaliações e outros produtos
      </Link>

      {!isOwner && product.status === 'ACTIVE' && (
        <div className="mt-4 flex flex-col gap-2">
          {error && <Alert tone="error">{error}</Alert>}
          {user?.role === 'BUYER' && (
            <Button variant="secondary" onClick={askProducer} loading={opening}>
              Converse com o vendedor
            </Button>
          )}
          {!user && (
            <p className="text-sm text-stone-600">
              <Link to="/entrar" state={{ from: `/produtos/${product.id}` }} className="font-semibold text-brand-800 underline">
                Entre
              </Link>{' '}
              como comprador para conversar com o vendedor antes de pedir.
            </p>
          )}
        </div>
      )}
    </Card>
    </section>
  )
}

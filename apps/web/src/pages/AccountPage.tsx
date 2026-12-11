import { Link } from 'react-router'

import { Card } from '../components/ui'
import { useAuth } from '../contexts/authContext'
import { ROLE_LABELS } from '../types/auth'

export function AccountPage() {
  const { user } = useAuth()
  if (!user) return null

  const memberSince = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long' }).format(
    new Date(user.createdAt),
  )

  const rows: [string, string][] = [
    ['Tipo de conta', ROLE_LABELS[user.role]],
    ['E-mail', user.email],
    ['Telefone', user.phone ?? 'Não informado'],
    ['Localização', `${user.city} – ${user.state}`],
    ['Membro desde', memberSince],
  ]
  if (user.producerProfile) {
    rows.splice(1, 0, ['Propriedade', user.producerProfile.farmName])
    if (user.producerProfile.productionType) {
      rows.splice(2, 0, ['Tipo de produção', user.producerProfile.productionType])
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-6 text-3xl font-extrabold tracking-tight text-stone-900">Olá, {user.name}</h1>
      <Card>
        <h2 className="mb-4 text-lg font-semibold text-stone-900">Seus dados</h2>
        <dl className="divide-y divide-stone-100">
          {rows.map(([label, value]) => (
            <div key={label} className="flex flex-col gap-0.5 py-3 sm:flex-row sm:gap-4">
              <dt className="text-sm text-stone-500 sm:w-40">{label}</dt>
              <dd className="break-words text-stone-900">{value}</dd>
            </div>
          ))}
        </dl>
      </Card>
      <div className="mt-6 flex flex-wrap gap-2">
        {(user.role === 'PRODUCER'
          ? [
              ['/demandas', 'Ver demandas de compradores'],
              ['/meus-produtos', 'Gerenciar meus produtos'],
            ]
          : [
              ['/minhas-demandas/nova', 'Publicar o que preciso'],
              ['/produtos', 'Ver produtos do campo'],
            ]
        ).map(([to, label], index) => (
          <Link
            key={to}
            to={to}
            className={
              index === 0
                ? 'rounded-lg bg-green-800 px-4 py-2.5 font-semibold text-white hover:bg-green-900'
                : 'rounded-lg border border-stone-300 bg-white px-4 py-2.5 font-semibold text-stone-800 hover:bg-stone-100'
            }
          >
            {label}
          </Link>
        ))}
      </div>
    </div>
  )
}

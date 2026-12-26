import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'

import { AvatarPicker } from '../components/AvatarPicker'
import { TextField } from '../components/FormField'
import { LocationFields } from '../components/LocationFields'
import { PrivacyCard } from '../components/PrivacyCard'
import { Alert, Button, Card } from '../components/ui'
import { useAuth } from '../contexts/authContext'
import { usePageTitle } from '../hooks/usePageTitle'
import { authService } from '../services/authService'
import { ApiError } from '../services/httpClient'
import { MAX_SLOGAN_LENGTH, ROLE_LABELS, type UpdateMePayload, type User } from '../types/auth'

interface FormState {
  name: string
  phone: string
  state: string
  city: string
  farmName: string
  productionType: string
  description: string
  slogan: string
}

const fromUser = (user: User): FormState => ({
  name: user.name,
  phone: user.phone ?? '',
  state: user.state,
  city: user.city,
  farmName: user.producerProfile?.farmName ?? '',
  productionType: user.producerProfile?.productionType ?? '',
  description: user.producerProfile?.description ?? '',
  slogan: user.producerProfile?.slogan ?? '',
})

function validate(form: FormState, isProducer: boolean): Record<string, string> {
  const errors: Record<string, string> = {}
  if (form.name.trim().length < 2) errors.name = 'Informe seu nome.'
  if (!form.state) errors.state = 'Escolha a UF.'
  else if (!form.city) errors.city = 'Escolha sua cidade.'
  if (isProducer && form.farmName.trim().length < 2) {
    errors['producerProfile.farmName'] = 'Informe o nome da propriedade.'
  }
  return errors
}

function ProfileForm({ user, onDone }: { user: User; onDone: (message: string | null) => void }) {
  const { updateUser } = useAuth()
  const isProducer = user.role === 'PRODUCER'
  const [form, setForm] = useState<FormState>(() => fromUser(user))
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const set = (field: keyof FormState) => (value: string) => setForm((current) => ({ ...current, [field]: value }))

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    const errors = validate(form, isProducer)
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) return

    const payload: UpdateMePayload = {
      name: form.name.trim(),
      phone: form.phone.trim(),
      state: form.state,
      city: form.city,
      ...(isProducer
        ? {
            producerProfile: {
              farmName: form.farmName.trim(),
              productionType: form.productionType.trim(),
              description: form.description.trim(),
              slogan: form.slogan.trim(),
            },
          }
        : {}),
    }

    setSaving(true)
    try {
      const { user: updated } = await authService.updateMe(payload)
      updateUser(updated)
      onDone('Dados atualizados.')
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message)
        setFieldErrors(err.fieldErrors())
      } else {
        setError('Não foi possível salvar. Tente novamente.')
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      {error && <Alert tone="error">{error}</Alert>}
      <TextField
        label="Nome"
        autoComplete="name"
        value={form.name}
        onChange={(e) => set('name')(e.target.value)}
        error={fieldErrors.name}
      />
      <TextField
        label="Telefone (opcional)"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        placeholder="(11) 99999-9999"
        hint="Só aparece para a outra parte depois que um pedido ou oferta é aceito."
        value={form.phone}
        onChange={(e) => set('phone')(e.target.value)}
        error={fieldErrors.phone}
      />
      <LocationFields
        value={{ state: form.state, city: form.city }}
        onChange={(location) => setForm((current) => ({ ...current, ...location }))}
        errors={{ state: fieldErrors.state, city: fieldErrors.city }}
      />

      {isProducer && (
        <>
          <TextField
            label="Nome da propriedade"
            value={form.farmName}
            onChange={(e) => set('farmName')(e.target.value)}
            error={fieldErrors['producerProfile.farmName']}
          />
          <TextField
            label="Tipo de produção (opcional)"
            placeholder="Ex.: orgânico, agroecológico, convencional"
            value={form.productionType}
            onChange={(e) => set('productionType')(e.target.value)}
            error={fieldErrors['producerProfile.productionType']}
          />
          <TextField
            label="Slogan (opcional)"
            placeholder="Ex.: Do nosso quintal para a sua mesa"
            maxLength={MAX_SLOGAN_LENGTH}
            hint={`Uma frase curta, até ${MAX_SLOGAN_LENGTH} caracteres. Aparece junto ao nome da propriedade.`}
            value={form.slogan}
            onChange={(e) => set('slogan')(e.target.value)}
            error={fieldErrors['producerProfile.slogan']}
          />
          <div className="flex flex-col gap-1">
            <label htmlFor="about-farm" className="text-sm font-semibold text-stone-800">
              Sobre a propriedade (opcional)
            </label>
            <textarea
              id="about-farm"
              rows={4}
              maxLength={2000}
              placeholder="Conte como você produz, há quanto tempo, o que torna sua produção especial…"
              className="w-full rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-base text-stone-900 shadow-sm focus:border-brand-700 focus:outline-none focus:ring-4 focus:ring-brand-700/15"
              value={form.description}
              onChange={(e) => set('description')(e.target.value)}
            />
            <p className="text-xs text-stone-500">Aparece para os compradores na página dos seus produtos.</p>
            {fieldErrors['producerProfile.description'] && (
              <p className="text-sm text-red-700">{fieldErrors['producerProfile.description']}</p>
            )}
          </div>
        </>
      )}

      <p className="text-sm text-stone-500">O e-mail ({user.email}) e o tipo de conta não podem ser alterados.</p>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={saving}>
          Salvar alterações
        </Button>
        <Button type="button" variant="secondary" onClick={() => onDone(null)} disabled={saving}>
          Cancelar
        </Button>
      </div>
    </form>
  )
}

/** Foto de perfil: envia e remove na hora, sem passar por "Editar dados". */
function AvatarCard({ user }: { user: User }) {
  const { updateUser } = useAuth()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function run(action: () => Promise<{ user: User }>) {
    setError(null)
    setBusy(true)
    try {
      updateUser((await action()).user)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível salvar a foto. Tente novamente.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card>
      <h2 className="mb-4 text-lg font-semibold text-stone-900">Foto de perfil</h2>
      <AvatarPicker
        name={user.name}
        previewUrl={user.avatarId ? authService.avatarUrl(user.avatarId) : null}
        onSelect={(blob) => run(() => authService.setAvatar(blob))}
        onRemove={() => run(() => authService.removeAvatar())}
        busy={busy}
        error={error}
        hint={
          user.role === 'PRODUCER'
            ? 'Sua foto ou a logo da propriedade. Aparece para os compradores nos seus produtos.'
            : 'JPEG, PNG ou WebP. Aparece no menu e nas suas conversas.'
        }
      />
    </Card>
  )
}

/** Troca de senha de quem está logado: exige a senha atual. */
function ChangePasswordCard() {
  const [open, setOpen] = useState(false)
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  function reset() {
    setCurrent('')
    setNext('')
    setConfirm('')
    setFieldErrors({})
    setError(null)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const errors: Record<string, string> = {}
    if (!current) errors.currentPassword = 'Informe a senha atual.'
    if (next.length < 8) errors.newPassword = 'A senha deve ter pelo menos 8 caracteres.'
    if (confirm !== next) errors.confirm = 'As senhas não são iguais.'
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) return

    setError(null)
    setSubmitting(true)
    try {
      await authService.changePassword(current, next)
      reset()
      setOpen(false)
      setDone(true)
    } catch (err) {
      if (err instanceof ApiError) {
        setFieldErrors(err.fieldErrors())
        if (err.details.length === 0) setError(err.message)
      } else setError('Não foi possível alterar a senha. Tente novamente.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-stone-900">Senha</h2>
          <p className="text-sm text-stone-600">Troque sua senha quando quiser. Você vai precisar da senha atual.</p>
        </div>
        {!open && (
          <Button
            variant="secondary"
            onClick={() => {
              setDone(false)
              setOpen(true)
            }}
          >
            Alterar senha
          </Button>
        )}
      </div>
      {done && (
        <div className="mt-4">
          <Alert tone="success">Senha alterada com sucesso.</Alert>
        </div>
      )}
      {open && (
        <form onSubmit={handleSubmit} noValidate className="mt-5 flex flex-col gap-4">
          {error && <Alert tone="error">{error}</Alert>}
          <TextField
            label="Senha atual"
            type="password"
            autoComplete="current-password"
            value={current}
            error={fieldErrors.currentPassword}
            onChange={(e) => setCurrent(e.target.value)}
          />
          <TextField
            label="Nova senha"
            type="password"
            autoComplete="new-password"
            hint="Pelo menos 8 caracteres."
            value={next}
            error={fieldErrors.newPassword}
            onChange={(e) => setNext(e.target.value)}
          />
          <TextField
            label="Confirme a nova senha"
            type="password"
            autoComplete="new-password"
            value={confirm}
            error={fieldErrors.confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
          <div className="flex flex-wrap gap-2">
            <Button type="submit" loading={submitting}>
              Salvar nova senha
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                reset()
                setOpen(false)
              }}
            >
              Cancelar
            </Button>
          </div>
          <p className="text-sm text-stone-600">
            Esqueceu a senha atual?{' '}
            <Link to="/esqueci-senha" className="font-semibold text-brand-800 underline">
              Receber link por e-mail
            </Link>
          </p>
        </form>
      )}
    </Card>
  )
}

export function AccountPage() {
  usePageTitle('Minha conta')
  const { user } = useAuth()
  const [editing, setEditing] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  if (!user) return null

  const memberSince = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long' }).format(new Date(user.createdAt))

  const rows: [string, string][] = [
    ['Nome', user.name],
    ['Tipo de conta', ROLE_LABELS[user.role]],
    ['E-mail', user.email],
    ['Telefone', user.phone ?? 'Não informado'],
    ['Localização', `${user.city} – ${user.state}`],
    ['Membro desde', memberSince],
  ]
  if (user.producerProfile) {
    rows.splice(2, 0, ['Propriedade', user.producerProfile.farmName])
    if (user.producerProfile.productionType) {
      rows.splice(3, 0, ['Tipo de produção', user.producerProfile.productionType])
    }
    if (user.producerProfile.slogan) {
      rows.splice(3, 0, ['Slogan', user.producerProfile.slogan])
    }
    if (user.producerProfile.description) {
      rows.push(['Sobre a propriedade', user.producerProfile.description])
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-6 text-3xl font-extrabold tracking-tight text-stone-900">Olá, {user.name.split(' ')[0]}</h1>
      {notice && !editing && (
        <div className="mb-4">
          <Alert tone="success">{notice}</Alert>
        </div>
      )}
      <Card>
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-stone-900">{editing ? 'Editar dados' : 'Seus dados'}</h2>
          {!editing && (
            <Button
              variant="secondary"
              onClick={() => {
                setNotice(null)
                setEditing(true)
              }}
            >
              Editar dados
            </Button>
          )}
        </div>
        {editing ? (
          <ProfileForm
            user={user}
            onDone={(message) => {
              setNotice(message)
              setEditing(false)
            }}
          />
        ) : (
          <dl className="divide-y divide-stone-100">
            {rows.map(([label, value]) => (
              <div key={label} className="flex flex-col gap-0.5 py-3 sm:flex-row sm:gap-4">
                <dt className="text-sm text-stone-500 sm:w-40 sm:shrink-0">{label}</dt>
                <dd className="whitespace-pre-line break-words text-stone-900">{value}</dd>
              </div>
            ))}
          </dl>
        )}
      </Card>
      {!editing && (
        <div className="mt-4 flex flex-col gap-4">
          <AvatarCard user={user} />
          <ChangePasswordCard />
          <PrivacyCard />
        </div>
      )}
      {!editing && (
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
                  ? 'rounded-xl bg-brand-800 px-4 py-2.5 font-semibold text-white hover:bg-brand-900'
                  : 'rounded-xl border border-stone-300 bg-white px-4 py-2.5 font-semibold text-stone-800 hover:bg-stone-100'
              }
            >
              {label}
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}

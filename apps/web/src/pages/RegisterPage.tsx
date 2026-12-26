import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'

import { TextField } from '../components/FormField'
import { AuthShell } from '../components/AuthShell'
import { AvatarPicker } from '../components/AvatarPicker'
import { LocationFields } from '../components/LocationFields'
import { Alert, Button } from '../components/ui'
import { useAuth } from '../contexts/authContext'
import { usePageTitle } from '../hooks/usePageTitle'
import { authService } from '../services/authService'
import { ApiError } from '../services/httpClient'
import { MAX_SLOGAN_LENGTH, type RegisterPayload } from '../types/auth'

type AccountType = RegisterPayload['role']

interface FormState {
  name: string
  email: string
  password: string
  phone: string
  city: string
  state: string
  farmName: string
  productionType: string
  slogan: string
  acceptTerms: boolean
}

const initialForm: FormState = {
  name: '',
  email: '',
  password: '',
  phone: '',
  city: '',
  state: '',
  farmName: '',
  productionType: '',
  slogan: '',
  acceptTerms: false,
}

// Validação no cliente só para dar retorno rápido; a API valida tudo de novo.
function validate(form: FormState, role: AccountType): Record<string, string> {
  const errors: Record<string, string> = {}
  if (form.name.trim().length < 2) errors.name = 'Informe seu nome.'
  if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) errors.email = 'Informe um e-mail válido.'
  if (form.password.length < 8) errors.password = 'A senha deve ter pelo menos 8 caracteres.'
  if (!form.state) errors.state = 'Escolha a UF.'
  else if (!form.city) errors.city = 'Escolha sua cidade.'
  if (role === 'PRODUCER' && form.farmName.trim().length < 2) {
    errors['producerProfile.farmName'] = 'Informe o nome da propriedade.'
  }
  if (!form.acceptTerms) errors.acceptTerms = 'Para criar a conta, aceite os Termos de uso e a Política de privacidade.'
  return errors
}

export function RegisterPage() {
  usePageTitle('Criar conta')
  const { status } = useAuth()
  const navigate = useNavigate()

  const [role, setRole] = useState<AccountType>('BUYER')
  const [form, setForm] = useState<FormState>(initialForm)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null)

  // Libera a prévia da memória ao trocar de foto ou sair da tela.
  useEffect(() => () => {
    if (photo) URL.revokeObjectURL(photo.url)
  }, [photo])

  if (status === 'authenticated') return <Navigate to="/minha-conta" replace />

  const update = (field: keyof FormState) => (value: string) =>
    setForm((current) => ({ ...current, [field]: value }))

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)

    const errors = validate(form, role)
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) return

    const payload: RegisterPayload = {
      name: form.name.trim(),
      email: form.email.trim(),
      password: form.password,
      phone: form.phone.trim() || undefined,
      city: form.city.trim(),
      state: form.state,
      role,
      producerProfile:
        role === 'PRODUCER'
          ? {
              farmName: form.farmName.trim(),
              productionType: form.productionType.trim() || undefined,
              slogan: form.slogan.trim() || undefined,
            }
          : undefined,
      acceptTerms: true,
    }

    setSubmitting(true)
    try {
      // Cria a conta sem entrar: a pessoa confirma o acesso na tela de login.
      const { token } = await authService.register(payload)
      // A foto vai depois da conta criada, com o token do cadastro. Se falhar,
      // a conta continua valendo e a pessoa é avisada no login.
      let avatarFailed = false
      if (photo) {
        try {
          await authService.setAvatar(photo.blob, token)
        } catch {
          avatarFailed = true
        }
      }
      navigate('/entrar', { replace: true, state: { registeredEmail: payload.email, avatarFailed } })
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message)
        setFieldErrors(err.fieldErrors())
      } else {
        setError('Não foi possível criar a conta. Tente novamente.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthShell>
        <h1 className="mb-1 text-3xl font-extrabold tracking-tight text-stone-900">Criar conta</h1>
        <p className="mb-6 text-sm text-stone-600">Leva menos de um minuto.</p>

        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
          {error && <Alert tone="error">{error}</Alert>}

          <fieldset>
            <legend className="mb-2 text-sm font-medium text-stone-800">Eu quero</legend>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  ['BUYER', 'Comprar', 'Consumidor, restaurante ou comércio'],
                  ['PRODUCER', 'Vender', 'Produtor rural'],
                ] as const
              ).map(([value, title, subtitle]) => (
                <label
                  key={value}
                  className={`cursor-pointer rounded-lg border p-3 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-700 ${
                    role === value ? 'border-brand-800 bg-brand-50' : 'border-stone-300 bg-white'
                  }`}
                >
                  <input
                    type="radio"
                    name="role"
                    value={value}
                    checked={role === value}
                    onChange={() => setRole(value)}
                    className="sr-only"
                  />
                  <span className="block font-semibold text-stone-900">{title}</span>
                  <span className="block text-xs text-stone-600">{subtitle}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <AvatarPicker
            name={form.name}
            previewUrl={photo?.url ?? null}
            onSelect={(blob) => setPhoto({ blob, url: URL.createObjectURL(blob) })}
            onRemove={() => setPhoto(null)}
            busy={submitting}
            hint={
              role === 'PRODUCER'
                ? 'Opcional. Sua foto ou a logo da propriedade aparece para os compradores.'
                : 'Opcional. JPEG, PNG ou WebP.'
            }
          />

          <TextField
            label={role === 'BUYER' ? 'Seu nome ou nome do estabelecimento' : 'Seu nome'}
            autoComplete="name"
            value={form.name}
            onChange={(e) => update('name')(e.target.value)}
            error={fieldErrors.name}
          />

          {role === 'PRODUCER' && (
            <>
              <TextField
                label="Nome da propriedade"
                placeholder="Ex.: Sítio Boa Vista"
                value={form.farmName}
                onChange={(e) => update('farmName')(e.target.value)}
                error={fieldErrors['producerProfile.farmName']}
              />
              <TextField
                label="Tipo de produção (opcional)"
                placeholder="Ex.: orgânico, agroecológico, convencional"
                value={form.productionType}
                onChange={(e) => update('productionType')(e.target.value)}
                error={fieldErrors['producerProfile.productionType']}
              />
              <TextField
                label="Slogan (opcional)"
                placeholder="Ex.: Do nosso quintal para a sua mesa"
                maxLength={MAX_SLOGAN_LENGTH}
                hint={`Uma frase curta, até ${MAX_SLOGAN_LENGTH} caracteres. Aparece junto ao nome da propriedade.`}
                value={form.slogan}
                onChange={(e) => update('slogan')(e.target.value)}
                error={fieldErrors['producerProfile.slogan']}
              />
            </>
          )}

          <TextField
            label="E-mail"
            type="email"
            autoComplete="email"
            inputMode="email"
            value={form.email}
            onChange={(e) => update('email')(e.target.value)}
            error={fieldErrors.email}
          />
          <TextField
            label="Senha"
            type="password"
            autoComplete="new-password"
            hint="Mínimo de 8 caracteres."
            value={form.password}
            onChange={(e) => update('password')(e.target.value)}
            error={fieldErrors.password}
          />
          <TextField
            label="Telefone (opcional)"
            type="tel"
            autoComplete="tel"
            inputMode="tel"
            placeholder="(11) 99999-9999"
            value={form.phone}
            onChange={(e) => update('phone')(e.target.value)}
            error={fieldErrors.phone}
          />

          <LocationFields
            value={{ state: form.state, city: form.city }}
            onChange={(location) => setForm((current) => ({ ...current, ...location }))}
            errors={{ state: fieldErrors.state, city: fieldErrors.city }}
          />

          <div className="flex flex-col gap-1">
            <label className="flex items-start gap-2 text-sm text-stone-800">
              <input
                type="checkbox"
                className="mt-0.5 size-4 shrink-0 accent-brand-800"
                checked={form.acceptTerms}
                aria-invalid={fieldErrors.acceptTerms ? true : undefined}
                aria-describedby={fieldErrors.acceptTerms ? 'accept-terms-error' : undefined}
                onChange={(e) => setForm((current) => ({ ...current, acceptTerms: e.target.checked }))}
              />
              <span>
                Li e aceito os{' '}
                <Link to="/termos" target="_blank" rel="noopener" className="font-semibold text-brand-800 underline">
                  Termos de uso
                </Link>{' '}
                e a{' '}
                <Link to="/privacidade" target="_blank" rel="noopener" className="font-semibold text-brand-800 underline">
                  Política de privacidade
                </Link>
                <span className="sr-only"> (abrem em nova aba)</span>.
              </span>
            </label>
            {fieldErrors.acceptTerms && (
              <p id="accept-terms-error" className="text-sm text-red-700">
                {fieldErrors.acceptTerms}
              </p>
            )}
          </div>

          <Button type="submit" loading={submitting}>
            Criar conta
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-stone-600">
          Já tem conta?{' '}
          <Link to="/entrar" className="font-semibold text-brand-800 underline">
            Entrar
          </Link>
        </p>
    </AuthShell>
  )
}

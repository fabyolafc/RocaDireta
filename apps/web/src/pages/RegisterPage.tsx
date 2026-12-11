import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'

import { SelectField, TextField } from '../components/FormField'
import { AuthShell } from '../components/AuthShell'
import { Alert, Button } from '../components/ui'
import { useAuth } from '../contexts/authContext'
import { ApiError } from '../services/httpClient'
import { BRAZILIAN_STATES, type RegisterPayload } from '../types/auth'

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
}

// Validação no cliente só para dar retorno rápido; a API valida tudo de novo.
function validate(form: FormState, role: AccountType): Record<string, string> {
  const errors: Record<string, string> = {}
  if (form.name.trim().length < 2) errors.name = 'Informe seu nome.'
  if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) errors.email = 'Informe um e-mail válido.'
  if (form.password.length < 8) errors.password = 'A senha deve ter pelo menos 8 caracteres.'
  if (form.city.trim().length < 2) errors.city = 'Informe sua cidade.'
  if (!form.state) errors.state = 'Escolha a UF.'
  if (role === 'PRODUCER' && form.farmName.trim().length < 2) {
    errors['producerProfile.farmName'] = 'Informe o nome da propriedade.'
  }
  return errors
}

export function RegisterPage() {
  const { status, register } = useAuth()
  const navigate = useNavigate()

  const [role, setRole] = useState<AccountType>('BUYER')
  const [form, setForm] = useState<FormState>(initialForm)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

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
            }
          : undefined,
    }

    setSubmitting(true)
    try {
      await register(payload)
      navigate('/minha-conta', { replace: true })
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
                  className={`cursor-pointer rounded-lg border p-3 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-green-700 ${
                    role === value ? 'border-green-800 bg-green-50' : 'border-stone-300 bg-white'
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

          <div className="grid grid-cols-[1fr_6rem] gap-3">
            <TextField
              label="Cidade"
              autoComplete="address-level2"
              value={form.city}
              onChange={(e) => update('city')(e.target.value)}
              error={fieldErrors.city}
            />
            <SelectField
              label="UF"
              value={form.state}
              onChange={(e) => update('state')(e.target.value)}
              error={fieldErrors.state}
            >
              <option value="">—</option>
              {BRAZILIAN_STATES.map((uf) => (
                <option key={uf} value={uf}>
                  {uf}
                </option>
              ))}
            </SelectField>
          </div>

          <Button type="submit" loading={submitting}>
            Criar conta
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-stone-600">
          Já tem conta?{' '}
          <Link to="/entrar" className="font-semibold text-green-800 underline">
            Entrar
          </Link>
        </p>
    </AuthShell>
  )
}

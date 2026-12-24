import { z } from 'zod'

import { findCity } from '../domain/cities.js'
import { ACCEPT_TERMS_MESSAGE } from '../domain/legal.js'

export const BRAZILIAN_STATES = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA',
  'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
] as const

const email = z
  .string({ error: 'Informe o e-mail.' })
  .trim()
  .toLowerCase()
  .max(254, 'E-mail longo demais.')
  .pipe(z.email({ error: 'E-mail inválido.' }))

/**
 * Confere se a cidade existe naquela UF (lista do IBGE) e troca pelo nome
 * oficial, para que filtros por cidade encontrem todo mundo do mesmo lugar.
 */
export function refineCity(data: { city?: string; state?: (typeof BRAZILIAN_STATES)[number] }, ctx: z.RefinementCtx) {
  if (data.city === undefined || data.state === undefined) return
  if (!findCity(data.state, data.city)) {
    ctx.addIssue({ code: 'custom', path: ['city'], message: 'Escolha uma cidade da UF selecionada.' })
  }
}

export function withOfficialCity<T extends { city?: string; state?: (typeof BRAZILIAN_STATES)[number] }>(data: T): T {
  if (data.city === undefined || data.state === undefined) return data
  return { ...data, city: findCity(data.state, data.city) ?? data.city }
}

export const cityField = z
  .string({ error: 'Informe a cidade.' })
  .trim()
  .min(2, 'Cidade inválida.')
  .max(120, 'Cidade longa demais.')

export const stateField = z
  .string({ error: 'Informe a UF.' })
  .trim()
  .toUpperCase()
  .pipe(z.enum(BRAZILIAN_STATES, { error: 'UF inválida.' }))

export const producerProfileSchema = z
  .object({
    farmName: z
      .string({ error: 'Informe o nome da propriedade.' })
      .trim()
      .min(2, 'Nome da propriedade muito curto.')
      .max(120, 'Nome da propriedade longo demais.'),
    description: z.string().trim().max(2000, 'Descrição longa demais.').optional(),
    productionType: z.string().trim().max(120, 'Tipo de produção longo demais.').optional(),
    slogan: z.string().trim().max(80, 'Slogan longo demais (até 80 caracteres).').optional(),
  })
  .strict()

/** Regra única de senha nova: cadastro, redefinição e troca. */
export const newPasswordField = z
  .string({ error: 'Informe a senha.' })
  .min(8, 'A senha deve ter pelo menos 8 caracteres.')
  .max(128, 'A senha deve ter no máximo 128 caracteres.')

export const registerSchema = z
  .object({
    name: z
      .string({ error: 'Informe o nome.' })
      .trim()
      .min(2, 'Nome muito curto.')
      .max(120, 'Nome longo demais.'),
    email,
    password: newPasswordField,
    phone: z
      .string()
      .trim()
      .regex(/^[0-9()+\-\s]{8,20}$/, 'Telefone inválido.')
      .optional(),
    city: cityField,
    state: stateField,
    // ADMIN nunca é auto-cadastrado.
    role: z.enum(['PRODUCER', 'BUYER'], { error: 'Escolha produtor ou comprador.' }),
    producerProfile: producerProfileSchema.optional(),
    // Concordância explícita: só `true` passa (ausente ou false: 400).
    acceptTerms: z.literal(true, { error: ACCEPT_TERMS_MESSAGE }),
  })
  .strict()
  .superRefine((data, ctx) => {
    refineCity(data, ctx)
    if (data.role === 'PRODUCER' && !data.producerProfile) {
      ctx.addIssue({
        code: 'custom',
        path: ['producerProfile', 'farmName'],
        message: 'Informe o nome da propriedade.',
      })
    }
    if (data.role === 'BUYER' && data.producerProfile) {
      ctx.addIssue({
        code: 'custom',
        path: ['producerProfile'],
        message: 'Perfil de produtor só pode ser enviado por produtores.',
      })
    }
  })
  .transform(withOfficialCity)

export type RegisterInput = z.infer<typeof registerSchema>

export const loginSchema = z
  .object({
    email,
    // Sem regra de tamanho mínimo no login: não revelar a política de senha.
    password: z.string({ error: 'Informe a senha.' }).min(1, 'Informe a senha.').max(128),
  })
  .strict()

export type LoginInput = z.infer<typeof loginSchema>

const optionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} longo demais.`)
    // Texto vazio apaga o campo.
    .transform((value) => value || null)

/** Edição dos próprios dados. E-mail, senha e papel não mudam por aqui. */
export const updateMeSchema = z
  .object({
    name: z.string().trim().min(2, 'Nome muito curto.').max(120, 'Nome longo demais.').optional(),
    phone: z
      .string()
      .trim()
      .refine((value) => value === '' || /^[0-9()+\-\s]{8,20}$/.test(value), 'Telefone inválido.')
      .transform((value) => value || null)
      .optional(),
    city: cityField.optional(),
    state: stateField.optional(),
    producerProfile: z
      .object({
        farmName: z
          .string()
          .trim()
          .min(2, 'Nome da propriedade muito curto.')
          .max(120, 'Nome da propriedade longo demais.')
          .optional(),
        description: optionalText(2000, 'Descrição').optional(),
        productionType: optionalText(120, 'Tipo de produção').optional(),
        slogan: z
          .string()
          .trim()
          .max(80, 'Slogan longo demais (até 80 caracteres).')
          .transform((value) => value || null)
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .refine((data) => Object.values(data).some((value) => value !== undefined), 'Nada para alterar.')

export type UpdateMeInput = z.infer<typeof updateMeSchema>

export const forgotPasswordSchema = z.object({ email }).strict()

export const resetPasswordSchema = z
  .object({
    // 32 bytes em base64url. Formato errado = link inválido, sem consultar o banco.
    token: z.string({ error: 'Link inválido.' }).regex(/^[A-Za-z0-9_-]{43}$/, 'Link inválido.'),
    password: newPasswordField,
  })
  .strict()

/** Excluir a conta pede a senha de novo (o token sozinho não basta). */
export const deleteAccountSchema = z
  .object({
    password: z.string({ error: 'Informe sua senha.' }).min(1, 'Informe sua senha.').max(128),
  })
  .strict()

export const changePasswordSchema = z
  .object({
    currentPassword: z.string({ error: 'Informe a senha atual.' }).min(1, 'Informe a senha atual.').max(128),
    newPassword: newPasswordField,
  })
  .strict()

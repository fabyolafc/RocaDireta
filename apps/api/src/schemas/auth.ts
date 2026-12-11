import { z } from 'zod'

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

const producerProfileSchema = z
  .object({
    farmName: z
      .string({ error: 'Informe o nome da propriedade.' })
      .trim()
      .min(2, 'Nome da propriedade muito curto.')
      .max(120, 'Nome da propriedade longo demais.'),
    description: z.string().trim().max(2000, 'Descrição longa demais.').optional(),
    productionType: z.string().trim().max(120, 'Tipo de produção longo demais.').optional(),
  })
  .strict()

export const registerSchema = z
  .object({
    name: z
      .string({ error: 'Informe o nome.' })
      .trim()
      .min(2, 'Nome muito curto.')
      .max(120, 'Nome longo demais.'),
    email,
    password: z
      .string({ error: 'Informe a senha.' })
      .min(8, 'A senha deve ter pelo menos 8 caracteres.')
      .max(128, 'A senha deve ter no máximo 128 caracteres.'),
    phone: z
      .string()
      .trim()
      .regex(/^[0-9()+\-\s]{8,20}$/, 'Telefone inválido.')
      .optional(),
    city: z
      .string({ error: 'Informe a cidade.' })
      .trim()
      .min(2, 'Cidade inválida.')
      .max(120, 'Cidade longa demais.'),
    state: z
      .string({ error: 'Informe a UF.' })
      .trim()
      .toUpperCase()
      .pipe(z.enum(BRAZILIAN_STATES, { error: 'UF inválida.' })),
    // ADMIN nunca é auto-cadastrado.
    role: z.enum(['PRODUCER', 'BUYER'], { error: 'Escolha produtor ou comprador.' }),
    producerProfile: producerProfileSchema.optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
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

export type RegisterInput = z.infer<typeof registerSchema>

export const loginSchema = z
  .object({
    email,
    // Sem regra de tamanho mínimo no login: não revelar a política de senha.
    password: z.string({ error: 'Informe a senha.' }).min(1, 'Informe a senha.').max(128),
  })
  .strict()

export type LoginInput = z.infer<typeof loginSchema>

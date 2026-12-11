import { z } from 'zod'

export { BRAZILIAN_STATES } from './auth.js'

/**
 * Decimal positivo vindo do cliente como número ou texto ("12,5", "12.50").
 * Sai como string normalizada com ponto, pronta para o Prisma Decimal,
 * sem passar por aritmética de ponto flutuante.
 */
export function decimalString(options: {
  integerDigits: number
  scale: number
  allowZero?: boolean
  label: string
}) {
  const pattern = new RegExp(`^\\d{1,${options.integerDigits}}(\\.\\d{1,${options.scale}})?$`)
  return z
    .union([z.number(), z.string()], { error: `Informe ${options.label}.` })
    .transform((value) => String(value).trim().replace(',', '.'))
    .pipe(
      z
        .string()
        .regex(
          pattern,
          `${capitalize(options.label)} inválido: use até ${options.scale} casas decimais.`,
        )
        .refine((value) => options.allowZero || /[1-9]/.test(value), {
          message: `${capitalize(options.label)} deve ser maior que zero.`,
        }),
    )
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export const idParamSchema = z.object({
  id: z.uuid({ error: 'Identificador inválido.' }),
})

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).max(1000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
})

/** Query string "true"/"false" → boolean. Ausente → undefined. */
export const queryBoolean = z
  .enum(['true', 'false'], { error: 'Use true ou false.' })
  .transform((value) => value === 'true')

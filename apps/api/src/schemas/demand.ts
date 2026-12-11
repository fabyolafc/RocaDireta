import { z } from 'zod'

import { DEMAND_FREQUENCIES } from '../types/demand.js'
import { UNITS } from '../types/product.js'
import { BRAZILIAN_STATES, decimalString, paginationSchema } from './common.js'

const uf = z
  .string({ error: 'Informe a UF.' })
  .trim()
  .toUpperCase()
  .pipe(z.enum(BRAZILIAN_STATES, { error: 'UF inválida.' }))

const demandFields = {
  productName: z
    .string({ error: 'Informe o produto.' })
    .trim()
    .min(2, 'Nome do produto muito curto.')
    .max(120, 'Nome do produto longo demais.'),
  categoryId: z.uuid({ error: 'Categoria inválida.' }).nullable(),
  quantity: decimalString({ integerDigits: 9, scale: 3, label: 'a quantidade' }),
  unit: z.enum(UNITS, { error: 'Unidade inválida.' }),
  maxPrice: decimalString({ integerDigits: 10, scale: 2, label: 'o preço máximo' }).nullable(),
  neededUntil: z.iso.date({ error: 'Data inválida (use AAAA-MM-DD).' }),
  frequency: z.enum(DEMAND_FREQUENCIES, { error: 'Frequência inválida.' }),
  deliveryCity: z
    .string({ error: 'Informe a cidade de entrega.' })
    .trim()
    .min(2, 'Cidade inválida.')
    .max(120, 'Cidade longa demais.'),
  deliveryState: uf,
  notes: z.string().trim().max(1000, 'Observações longas demais.').nullable(),
}

export const createDemandSchema = z
  .object({
    ...demandFields,
    categoryId: demandFields.categoryId.optional(),
    maxPrice: demandFields.maxPrice.optional(),
    frequency: demandFields.frequency.default('ONCE'),
    notes: demandFields.notes.optional(),
  })
  .strict()

export type CreateDemandInput = z.infer<typeof createDemandSchema>

export const updateDemandSchema = z
  .object({
    ...demandFields,
    // Só o encerramento manual: CANCELLED usa DELETE; aceitar oferta fecha sozinho.
    status: z.enum(['CLOSED', 'CANCELLED'], { error: 'Status inválido.' }),
  })
  .strict()
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Envie ao menos um campo para atualizar.',
  })

export type UpdateDemandInput = z.infer<typeof updateDemandSchema>

export const demandSearchSchema = paginationSchema.extend({
  q: z.string().trim().max(80, 'Busca longa demais.').optional(),
  categoryId: z.uuid({ error: 'Categoria inválida.' }).optional(),
  state: uf.optional(),
  city: z.string().trim().min(2).max(120).optional(),
})

export type DemandSearchInput = z.infer<typeof demandSearchSchema>

export const createInterestSchema = z
  .object({
    quantityOffered: decimalString({ integerDigits: 9, scale: 3, label: 'a quantidade' }),
    priceOffered: decimalString({ integerDigits: 10, scale: 2, label: 'o preço' }),
    message: z.string().trim().max(1000, 'Mensagem longa demais.').optional(),
    productId: z.uuid({ error: 'Produto inválido.' }).optional(),
  })
  .strict()

export type CreateInterestInput = z.infer<typeof createInterestSchema>

/**
 * Produtor: edita valores ou retira (status WITHDRAWN).
 * Comprador: aceita ou recusa (status ACCEPTED | REJECTED).
 * Quem pode fazer o quê é decidido no serviço, pela máquina de estados.
 */
export const updateInterestSchema = z
  .object({
    quantityOffered: decimalString({ integerDigits: 9, scale: 3, label: 'a quantidade' }),
    priceOffered: decimalString({ integerDigits: 10, scale: 2, label: 'o preço' }),
    message: z.string().trim().max(1000, 'Mensagem longa demais.').nullable(),
    status: z.enum(['ACCEPTED', 'REJECTED', 'WITHDRAWN'], { error: 'Status inválido.' }),
    // No aceite: versão da oferta que o comprador viu. Se a oferta tiver sido
    // editada depois disso, o aceite é recusado (409) em vez de fechar outro valor.
    expectedUpdatedAt: z.iso.datetime({ error: 'Data inválida.' }),
  })
  .strict()
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Envie ao menos um campo para atualizar.',
  })
  .refine((data) => data.expectedUpdatedAt === undefined || data.status === 'ACCEPTED', {
    message: 'expectedUpdatedAt só vale ao aceitar uma oferta.',
    path: ['expectedUpdatedAt'],
  })
  .refine(
    (data) =>
      data.status === undefined ||
      (data.quantityOffered === undefined && data.priceOffered === undefined && data.message === undefined),
    { message: 'Mude o status separadamente da edição de valores.', path: ['status'] },
  )

export type UpdateInterestInput = z.infer<typeof updateInterestSchema>

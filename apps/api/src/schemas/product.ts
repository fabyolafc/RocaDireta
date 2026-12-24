import { z } from 'zod'

import { PRODUCT_STATUSES, UNITS } from '../types/product.js'
import {
  BRAZILIAN_STATES,
  decimalString,
  paginationSchema,
  queryBoolean,
} from './common.js'

const name = z
  .string({ error: 'Informe o nome do produto.' })
  .trim()
  .min(2, 'Nome muito curto.')
  .max(120, 'Nome longo demais.')

const description = z.string().trim().max(2000, 'Descrição longa demais.')

const price = decimalString({ integerDigits: 10, scale: 2, label: 'o preço' })

const unit = z.enum(UNITS, { error: 'Unidade inválida.' })

const availableDate = z.iso.date({ error: 'Data inválida (use AAAA-MM-DD).' })

const inspectionDeclared = z.boolean({ error: 'Valor inválido.' })

/** Ex.: "SIF 1234", "SIE-MG 123/2024". Texto curto; a plataforma não verifica. */
const inspectionRegistry = z
  .string({ error: 'Registro inválido.' })
  .trim()
  .max(40, 'Use no máximo 40 caracteres.')
  .regex(/^[\p{L}\d .\/-]*$/u, 'Use só letras, números, espaço, ponto, barra ou hífen.')
  // Vazio vale como "sem número"; preenchido, precisa ter ao menos uma letra ou um número.
  .refine((value) => value === '' || /[\p{L}\d]/u.test(value), 'Informe o número do registro, com letras ou números.')

export const createProductSchema = z
  .object({
    name,
    description: description.optional(),
    categoryId: z.uuid({ error: 'Escolha uma categoria.' }),
    quantity: decimalString({ integerDigits: 9, scale: 3, label: 'a quantidade' }),
    unit,
    price,
    availableDate: availableDate.optional(),
    deliveryAvailable: z.boolean().default(false),
    pickupAvailable: z.boolean().default(true),
    inspectionDeclared: inspectionDeclared.default(false),
    inspectionRegistry: inspectionRegistry.optional(),
  })
  .strict()
  .refine((data) => data.deliveryAvailable || data.pickupAvailable, {
    path: ['pickupAvailable'],
    message: 'Ofereça entrega, retirada ou as duas.',
  })

export type CreateProductInput = z.infer<typeof createProductSchema>

export const updateProductSchema = z
  .object({
    name,
    description: description.nullable(),
    categoryId: z.uuid({ error: 'Escolha uma categoria.' }),
    // Na edição o estoque pode chegar a zero (produto esgotado).
    quantity: decimalString({
      integerDigits: 9,
      scale: 3,
      allowZero: true,
      label: 'a quantidade',
    }),
    unit,
    price,
    availableDate,
    deliveryAvailable: z.boolean(),
    pickupAvailable: z.boolean(),
    status: z.enum(PRODUCT_STATUSES, { error: 'Status inválido.' }),
    inspectionDeclared,
    inspectionRegistry: inspectionRegistry.nullable(),
  })
  .strict()
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Envie ao menos um campo para atualizar.',
  })

export type UpdateProductInput = z.infer<typeof updateProductSchema>

export const PRODUCT_SORTS = ['recent', 'price_asc', 'price_desc'] as const

export const productSearchSchema = paginationSchema.extend({
  q: z.string().trim().max(80, 'Busca longa demais.').optional(),
  categoryId: z.uuid({ error: 'Categoria inválida.' }).optional(),
  // Produtos ativos de um produtor (perfil público).
  producerId: z.uuid({ error: 'Produtor inválido.' }).optional(),
  state: z
    .string()
    .trim()
    .toUpperCase()
    .pipe(z.enum(BRAZILIAN_STATES, { error: 'UF inválida.' }))
    .optional(),
  city: z.string().trim().min(2).max(120).optional(),
  delivery: queryBoolean.optional(),
  pickup: queryBoolean.optional(),
  maxPrice: decimalString({ integerDigits: 10, scale: 2, label: 'o preço máximo' }).optional(),
  sort: z.enum(PRODUCT_SORTS, { error: 'Ordenação inválida.' }).default('recent'),
})

export type ProductSearchInput = z.infer<typeof productSearchSchema>

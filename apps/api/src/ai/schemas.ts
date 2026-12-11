import { z } from 'zod'

/**
 * Resposta final do assistente. O modelo é instruído a seguir o JSON Schema
 * abaixo (structured outputs), mas a saída continua sendo entrada não
 * confiável: ela é validada de novo com Zod antes de qualquer uso.
 */
export const ITEM_TYPES = ['PRODUTO', 'DEMANDA'] as const

export const finalAnswerSchema = z.object({
  resposta: z.string().trim().min(1).max(4000),
  itens: z
    .array(
      z.object({
        tipo: z.enum(ITEM_TYPES),
        id: z.string(),
        motivo: z.string().trim().max(500),
      }),
    )
    .max(10),
  foraDoEscopo: z.boolean(),
})

export type FinalAnswer = z.infer<typeof finalAnswerSchema>

/** Mesmo contrato em JSON Schema, só com recursos aceitos pelos structured outputs. */
export const finalAnswerJsonSchema: Record<string, unknown> = {
  type: 'object',
  properties: {
    resposta: { type: 'string', description: 'Texto para a pessoa, em português.' },
    itens: {
      type: 'array',
      description: 'Produtos ou demandas vistos nas ferramentas que valem a pena abrir.',
      items: {
        type: 'object',
        properties: {
          tipo: { type: 'string', enum: [...ITEM_TYPES] },
          id: { type: 'string' },
          motivo: { type: 'string' },
        },
        required: ['tipo', 'id', 'motivo'],
        additionalProperties: false,
      },
    },
    foraDoEscopo: { type: 'boolean' },
  },
  required: ['resposta', 'itens', 'foraDoEscopo'],
  additionalProperties: false,
}

export const assistantRequestSchema = z
  .object({
    mensagem: z
      .string({ error: 'Escreva sua pergunta.' })
      .trim()
      .min(3, 'Escreva sua pergunta.')
      .max(1000, 'Pergunta longa demais (máximo de 1000 caracteres).'),
  })
  .strict()

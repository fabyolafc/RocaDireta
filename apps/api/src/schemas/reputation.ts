import { z } from 'zod'

export const createReviewSchema = z.object({
  rating: z
    .number({ error: 'Escolha uma nota de 1 a 5 estrelas.' })
    .int('Escolha uma nota de 1 a 5 estrelas.')
    .min(1, 'Escolha uma nota de 1 a 5 estrelas.')
    .max(5, 'Escolha uma nota de 1 a 5 estrelas.'),
  comment: z
    .string({ error: 'Comentário inválido.' })
    .trim()
    .max(1000, 'Use no máximo 1000 caracteres.')
    .optional()
    .transform((value) => (value ? value : null)),
})

export type CreateReviewInput = z.infer<typeof createReviewSchema>

export const producerIdParamSchema = z.object({
  producerId: z.uuid({ error: 'Identificador inválido.' }),
})

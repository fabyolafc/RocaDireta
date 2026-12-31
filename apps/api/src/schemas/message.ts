import { z } from 'zod'

export const MESSAGE_MAX_LENGTH = 2000

/**
 * Texto puro: o frontend exibe como texto (nunca como HTML). Removemos
 * caracteres de controle, exceto quebra de linha e tabulação.
 */
export const sendMessageSchema = z
  .object({
    content: z
      .string({ error: 'Escreva a mensagem.' })
      .transform((text) => text.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim())
      .pipe(
        z
          .string()
          .min(1, 'Escreva a mensagem.')
          .max(MESSAGE_MAX_LENGTH, `A mensagem pode ter até ${MESSAGE_MAX_LENGTH} caracteres.`),
      ),
  })
  .strict()

export const messageParamsSchema = z.object({
  id: z.uuid({ error: 'Identificador inválido.' }),
  messageId: z.uuid({ error: 'Identificador inválido.' }),
})

export type SendMessageInput = z.infer<typeof sendMessageSchema>

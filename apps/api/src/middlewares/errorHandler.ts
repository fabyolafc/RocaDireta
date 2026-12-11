import type { NextFunction, Request, Response } from 'express'
import { ZodError } from 'zod'

import { AppError } from '../utils/errors.js'

export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: 'Recurso não encontrado.',
      path: req.path,
    },
  })
}

function isBodyParserError(err: unknown): err is { type: string; status: number } {
  return (
    typeof err === 'object' &&
    err !== null &&
    'type' in err &&
    'status' in err &&
    typeof (err as { status: unknown }).status === 'number'
  )
}

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof ZodError) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Dados inválidos. Revise os campos destacados.',
        details: err.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      },
    })
    return
  }

  if (err instanceof AppError) {
    res.status(err.status).json({
      error: { code: err.code, message: err.message, details: err.details },
    })
    return
  }

  // JSON malformado ou corpo grande demais (express.json).
  if (isBodyParserError(err) && err.status >= 400 && err.status < 500) {
    const tooLarge = err.type === 'entity.too.large'
    const message = !tooLarge
      ? 'Corpo da requisição inválido.'
      : req.path.endsWith('/images')
        ? 'Foto grande demais. Cada foto pode ter até 2 MB.'
        : 'Requisição grande demais.'
    res.status(err.status).json({ error: { code: 'VALIDATION_ERROR', message } })
    return
  }

  // Falha inesperada: registra só nome e mensagem (sem corpo da requisição,
  // que pode conter senha) e responde sem detalhes internos.
  const name = err instanceof Error ? err.name : 'UnknownError'
  const message = err instanceof Error ? err.message : String(err)
  // eslint-disable-next-line no-console
  console.error(`[erro inesperado] ${name}: ${message}`)

  res.status(500).json({
    error: { code: 'INTERNAL_ERROR', message: 'Erro interno do servidor.' },
  })
}

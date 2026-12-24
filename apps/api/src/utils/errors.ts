export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'RATE_LIMITED'
  | 'INTERNAL_ERROR'
  | 'AI_NOT_CONFIGURED'
  | 'AI_UNAVAILABLE'
  | 'MAIL_NOT_CONFIGURED'
  | 'INVALID_RESET_TOKEN'

export interface ErrorDetail {
  path: string
  message: string
}

/**
 * Erro de negócio com status HTTP e mensagem segura para o cliente.
 * Qualquer outro erro vira 500 com mensagem genérica no errorHandler.
 */
export class AppError extends Error {
  readonly status: number
  readonly code: ErrorCode
  readonly details?: ErrorDetail[]

  constructor(status: number, code: ErrorCode, message: string, details?: ErrorDetail[]) {
    super(message)
    this.name = 'AppError'
    this.status = status
    this.code = code
    this.details = details
  }
}

export const unauthenticated = (message = 'Autenticação necessária.') =>
  new AppError(401, 'UNAUTHENTICATED', message)

export const forbidden = (message = 'Você não tem permissão para esta ação.') =>
  new AppError(403, 'FORBIDDEN', message)

export const notFound = (message = 'Recurso não encontrado.') =>
  new AppError(404, 'NOT_FOUND', message)

export const conflict = (message: string) => new AppError(409, 'CONFLICT', message)

/** Erro de validação apontando um campo, no mesmo formato do Zod. */
export const fieldError = (path: string, message: string) =>
  new AppError(400, 'VALIDATION_ERROR', 'Dados inválidos. Revise os campos destacados.', [{ path, message }])

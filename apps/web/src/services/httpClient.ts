const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3333'

export interface ApiErrorDetail {
  path: string
  message: string
}

/** Erro devolvido pela API no formato { error: { code, message, details } }. */
export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly details: ApiErrorDetail[]

  constructor(status: number, code: string, message: string, details: ApiErrorDetail[] = []) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }

  /** Mensagens de validação indexadas pelo caminho do campo (ex.: "email"). */
  fieldErrors(): Record<string, string> {
    return Object.fromEntries(this.details.map((d) => [d.path, d.message]))
  }
}

let authToken: string | null = null
let onUnauthorized: (() => void) | null = null

export function setAuthToken(token: string | null): void {
  authToken = token
}

/** Chamado quando uma requisição autenticada recebe 401 (sessão expirada). */
export function setUnauthorizedHandler(handler: (() => void) | null): void {
  onUnauthorized = handler
}

function isErrorBody(
  value: unknown,
): value is { error: { code: string; message: string; details?: ApiErrorDetail[] } } {
  if (typeof value !== 'object' || value === null || !('error' in value)) return false
  const error = (value as { error: unknown }).error
  return typeof error === 'object' && error !== null && 'message' in error
}

/** URL absoluta de um recurso da API (ex.: arquivo de foto usado em <img>). */
export function apiUrl(path: string): string {
  return `${API_URL}${path}`
}

/** Corpo JSON ou um arquivo enviado como está (com o Content-Type do próprio arquivo). */
type RequestBody = { json: unknown } | { file: Blob }

async function request<T>(method: string, path: string, body?: RequestBody, token = authToken): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (body && 'json' in body) headers['Content-Type'] = 'application/json'
  if (body && 'file' in body) headers['Content-Type'] = body.file.type
  if (token) headers.Authorization = `Bearer ${token}`

  let response: Response
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : 'file' in body ? body.file : JSON.stringify(body.json),
    })
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'Não foi possível conectar. Verifique sua internet.')
  }

  const data: unknown = response.status === 204 ? null : await response.json().catch(() => null)

  if (!response.ok) {
    if (response.status === 401 && token && token === authToken) onUnauthorized?.()
    if (isErrorBody(data)) {
      throw new ApiError(
        response.status,
        data.error.code,
        data.error.message,
        data.error.details ?? [],
      )
    }
    throw new ApiError(response.status, 'UNKNOWN', 'Algo deu errado. Tente novamente.')
  }

  return data as T
}

export const httpClient = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body: unknown) => request<T>('POST', path, { json: body }),
  put: <T>(path: string, body: unknown) => request<T>('PUT', path, { json: body }),
  patch: <T>(path: string, body: unknown) => request<T>('PATCH', path, { json: body }),
  /**
   * Envia um arquivo como corpo. `token` serve para um envio logo depois do
   * cadastro, antes de a pessoa entrar (a sessão do app ainda não existe).
   */
  upload: <T>(path: string, file: Blob, options: { method?: 'POST' | 'PUT'; token?: string } = {}) =>
    request<T>(options.method ?? 'POST', path, { file }, options.token ?? authToken),
  delete: <T>(path: string, body?: unknown) =>
    request<T>('DELETE', path, body === undefined ? undefined : { json: body }),
}

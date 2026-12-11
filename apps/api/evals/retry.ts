import { LlmUnavailableError, type LlmClient } from '../src/ai/llm.js'

/** Status que indicam limite de requisições ou indisponibilidade passageira. */
const TRANSIENT_STATUS = new Set([429, 500, 503])

export type RetryOptions = {
  /** Tentativas no total, contando a primeira. */
  attempts?: number
  /** Espera antes da 2ª tentativa; dobra a cada nova tentativa. */
  baseDelayMs?: number
  sleep?: (ms: number) => Promise<void>
  onRetry?: (info: { attempt: number; status: number; waitMs: number }) => void
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/**
 * Só para os evals: repete a chamada ao modelo quando o provedor responde
 * limite de requisições (429) ou indisponibilidade passageira (500/503). No
 * plano gratuito do Gemini, o CI pode bater no limite por minuto; isso é falha
 * de infraestrutura, não do agente. Outros erros (chave inválida, timeout,
 * resposta inválida) não são repetidos. Na API, o comportamento não muda: o
 * usuário vê "assistente indisponível".
 */
export function withRetryOnRateLimit(llm: LlmClient, options: RetryOptions = {}): LlmClient {
  const attempts = options.attempts ?? 4
  const baseDelayMs = options.baseDelayMs ?? 15_000
  const sleep = options.sleep ?? defaultSleep

  return async (request) => {
    for (let attempt = 1; ; attempt++) {
      try {
        return await llm(request)
      } catch (error) {
        const status = error instanceof LlmUnavailableError ? error.status : undefined
        if (status === undefined || !TRANSIENT_STATUS.has(status) || attempt >= attempts) throw error
        const waitMs = baseDelayMs * 2 ** (attempt - 1)
        options.onRetry?.({ attempt, status, waitMs })
        await sleep(waitMs)
      }
    }
  }
}

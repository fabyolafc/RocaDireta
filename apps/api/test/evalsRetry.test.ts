import { describe, expect, it } from 'vitest'

import { LlmUnavailableError, type LlmClient } from '../src/ai/llm.js'
import { withRetryOnRateLimit } from '../evals/retry.js'
import { finalTurn } from './scriptedLlm.js'

const answer = finalTurn({ resposta: 'ok', itens: [], foraDoEscopo: false })
const request = {} as Parameters<LlmClient>[0]

function failingThen(errors: (Error | null)[]) {
  let calls = 0
  const llm: LlmClient = async () => {
    const error = errors[calls++]
    if (error) throw error
    return answer
  }
  return { llm, calls: () => calls }
}

describe('retry dos evals quando o provedor limita requisições', () => {
  it('repete após 429 e devolve a resposta, com espera que dobra', async () => {
    const waits: number[] = []
    const { llm, calls } = failingThen([new LlmUnavailableError(429), new LlmUnavailableError(503), null])
    const wrapped = withRetryOnRateLimit(llm, { baseDelayMs: 10, sleep: async (ms) => void waits.push(ms) })

    await expect(wrapped(request)).resolves.toBe(answer)
    expect(calls()).toBe(3)
    expect(waits).toEqual([10, 20])
  })

  it('desiste depois do número máximo de tentativas e repassa o erro', async () => {
    const { llm, calls } = failingThen(Array.from({ length: 5 }, () => new LlmUnavailableError(429)))
    const wrapped = withRetryOnRateLimit(llm, { attempts: 3, baseDelayMs: 1, sleep: async () => {} })

    await expect(wrapped(request)).rejects.toMatchObject({ status: 429 })
    expect(calls()).toBe(3)
  })

  it('não repete chave inválida, timeout nem outros erros', async () => {
    for (const error of [new LlmUnavailableError(401), new LlmUnavailableError(undefined), new Error('bug')]) {
      const { llm, calls } = failingThen([error, null])
      const wrapped = withRetryOnRateLimit(llm, { baseDelayMs: 1, sleep: async () => {} })
      await expect(wrapped(request)).rejects.toBe(error)
      expect(calls()).toBe(1)
    }
  })
})

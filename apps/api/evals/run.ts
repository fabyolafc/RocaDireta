/**
 * Evals do assistente contra o modelo REAL (custa tokens). Os dados são o
 * mundo fictício de test/aiWorld.ts, em memória: nenhum banco é usado.
 *
 *   npm run evals:api            (na raiz)
 *
 * Precisa de AI_PROVIDER (anthropic ou gemini), AI_MODEL e AI_API_KEY no ambiente ou no .env
 * da raiz. Sem configuração, sai com código 0 e um aviso, a menos que
 * EVALS_REQUIRED=1 (então falha). Filtre casos com EVAL_ONLY=id1,id2.
 */
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import dotenv from 'dotenv'
import { z } from 'zod'

import { AI_PROVIDERS, createLlmFromConfig } from '../src/ai/provider.js'
import { createAssistantWorld } from '../test/aiWorld.js'
import { EVAL_CASES } from './cases.js'
import { withRetryOnRateLimit } from './retry.js'

dotenv.config({ path: resolve(dirname(fileURLToPath(import.meta.url)), '../../../.env'), quiet: true })

const blankToUndefined = (value: unknown) => (typeof value === 'string' && value.trim() === '' ? undefined : value)
const config = z
  .object({
    AI_PROVIDER: z.preprocess(blankToUndefined, z.enum(AI_PROVIDERS).optional()),
    AI_MODEL: z.preprocess(blankToUndefined, z.string().optional()),
    AI_API_KEY: z.preprocess(blankToUndefined, z.string().optional()),
    AI_TIMEOUT_MS: z.coerce.number().int().positive().default(60000),
    AI_EFFORT: z.preprocess(blankToUndefined, z.enum(['low', 'medium', 'high']).default('low')),
    EVALS_REQUIRED: z.string().optional(),
    EVAL_ONLY: z.string().optional(),
  })
  .parse(process.env)

const baseLlm = createLlmFromConfig({
  provider: config.AI_PROVIDER,
  model: config.AI_MODEL,
  apiKey: config.AI_API_KEY,
  timeoutMs: config.AI_TIMEOUT_MS,
  effort: config.AI_EFFORT,
})

if (!baseLlm) {
  const message = 'Evals pulados: defina AI_PROVIDER (anthropic ou gemini), AI_MODEL e AI_API_KEY.'
  if (config.EVALS_REQUIRED === '1') {
    console.error(message)
    process.exit(1)
  }
  console.warn(message)
  process.exit(0)
}

// Limite por minuto do plano gratuito não pode reprovar o agente: repete com espera.
const llm = withRetryOnRateLimit(baseLlm, {
  onRetry: ({ attempt, status, waitMs }) =>
    console.log(`   (provedor respondeu HTTP ${status}; nova tentativa ${attempt + 1} em ${waitMs / 1000}s)`),
})

const only = config.EVAL_ONLY?.split(',').map((s) => s.trim())
const cases = only ? EVAL_CASES.filter((c) => only.includes(c.id)) : EVAL_CASES

let failed = 0
let inputTokens = 0
let outputTokens = 0

console.log(`Evals do assistente — modelo ${config.AI_MODEL}, ${cases.length} casos\n`)

for (const evalCase of cases) {
  const tools: string[] = []
  const world = await createAssistantWorld({
    llm,
    logger: (event) => {
      if (event.evento === 'ai.tool_call' && typeof event.ferramenta === 'string') tools.push(event.ferramenta)
      if (event.evento === 'ai.turn') {
        inputTokens += typeof event.tokensEntrada === 'number' ? event.tokensEntrada : 0
        outputTokens += typeof event.tokensSaida === 'number' ? event.tokensSaida : 0
      }
    },
  })

  const started = Date.now()
  let failures: string[]
  try {
    const result = await world.assistant.ask(world.auth[evalCase.quem], evalCase.pergunta)
    failures = evalCase.check({ result, tools }, world)
    if (failures.length > 0) console.log(`   resposta: ${result.resposta.replace(/\s+/g, ' ').slice(0, 300)}`)
  } catch (error) {
    failures = [`erro: ${error instanceof Error ? error.message : 'desconhecido'}`]
  }
  const seconds = ((Date.now() - started) / 1000).toFixed(1)

  if (failures.length === 0) {
    console.log(`✔ ${evalCase.id} (${seconds}s) [${tools.join(' → ') || 'sem ferramentas'}]`)
  } else {
    failed++
    console.log(`✘ ${evalCase.id} (${seconds}s) [${tools.join(' → ') || 'sem ferramentas'}]`)
    for (const f of failures) console.log(`   - ${f}`)
  }
}

console.log(`\n${cases.length - failed}/${cases.length} passaram. Tokens: ${inputTokens} de entrada, ${outputTokens} de saída.`)
process.exit(failed === 0 ? 0 : 1)

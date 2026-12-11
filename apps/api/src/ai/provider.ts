import { createGeminiLlm } from './gemini.js'
import { createAnthropicLlm, type LlmClient } from './llm.js'

export const AI_PROVIDERS = ['anthropic', 'gemini'] as const
export type AiProvider = (typeof AI_PROVIDERS)[number]

export interface AiConfig {
  provider?: AiProvider | undefined
  model?: string | undefined
  apiKey?: string | undefined
  timeoutMs: number
  /** Só a Anthropic usa; no Gemini é ignorado. */
  effort: 'low' | 'medium' | 'high'
}

/**
 * Escolhe o adaptador pelo AI_PROVIDER. Sem provedor, modelo ou chave, devolve
 * null e o assistente fica desligado (o resto da API funciona normalmente).
 */
export function createLlmFromConfig(config: AiConfig): LlmClient | null {
  const { provider, model, apiKey, timeoutMs, effort } = config
  if (!provider || !model || !apiKey) return null
  switch (provider) {
    case 'anthropic':
      return createAnthropicLlm({ apiKey, model, timeoutMs, effort })
    case 'gemini':
      return createGeminiLlm({ apiKey, model, timeoutMs })
  }
}

export const AI_DISABLED_MESSAGE =
  'Assistente de IA desligado: defina AI_PROVIDER (anthropic ou gemini), AI_MODEL e AI_API_KEY no .env.'

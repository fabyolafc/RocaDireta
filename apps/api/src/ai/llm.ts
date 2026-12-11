import Anthropic from '@anthropic-ai/sdk'

type BetaMessageParam = Anthropic.Beta.Messages.BetaMessageParam
type BetaContentBlockParam = Anthropic.Beta.Messages.BetaContentBlockParam
type BetaTool = Anthropic.Beta.Messages.BetaTool

/**
 * Porta mínima entre o loop do agente e o provedor de LLM. O loop só conhece
 * este contrato; os testes usam um LLM roteirizado e não chamam a API real.
 */
export interface LlmRequest {
  system: string
  messages: BetaMessageParam[]
  tools: BetaTool[]
  /** JSON Schema da resposta final (structured outputs). */
  outputSchema: Record<string, unknown>
}

export interface LlmToolCall {
  id: string
  name: string
  input: unknown
}

export interface LlmTurn {
  stopReason: string | null
  /** Texto do turno (na resposta final, o JSON estruturado). */
  text: string
  toolCalls: LlmToolCall[]
  /** Conteúdo do assistente, devolvido intacto no próximo turno (inclui blocos de thinking). */
  assistantContent: BetaContentBlockParam[]
  usage: { inputTokens: number; outputTokens: number }
}

export type LlmClient = (request: LlmRequest) => Promise<LlmTurn>

/** Provedor fora do ar, sem crédito, timeout ou chave inválida. Vira 503 na API. */
export class LlmUnavailableError extends Error {
  readonly status: number | undefined

  constructor(status: number | undefined) {
    super(`Provedor de IA indisponível${status ? ` (HTTP ${status})` : ''}`)
    this.name = 'LlmUnavailableError'
    this.status = status
  }
}

/**
 * Modelos que aceitam o fallback do servidor em caso de recusa dos
 * classificadores de segurança: a API refaz o pedido em outro modelo na
 * mesma chamada. Para outros modelos a recusa chega como stop_reason "refusal".
 */
const MODELS_WITH_SERVER_FALLBACK = new Set([
  'claude-opus-5-5',
  'claude-opus-5',
  'claude-sonnet-5-5',
  'claude-fable-5-1',
  'claude-fable-5-2',
])

export interface AnthropicLlmOptions {
  apiKey: string
  model: string
  timeoutMs: number
  effort: 'low' | 'medium' | 'high'
}

export function createAnthropicLlm({ apiKey, model, timeoutMs, effort }: AnthropicLlmOptions): LlmClient {
  // A chave só existe aqui, no backend. maxRetries baixo: o usuário está esperando.
  const client = new Anthropic({ apiKey, timeout: timeoutMs, maxRetries: 1 })
  const withFallback = MODELS_WITH_SERVER_FALLBACK.has(model)

  return async (request) => {
    const params: Anthropic.Beta.Messages.MessageCreateParamsNonStreaming = {
      model,
      max_tokens: 16000,
      system: request.system,
      messages: request.messages,
      tools: request.tools,
      output_config: { effort, format: { type: 'json_schema', schema: request.outputSchema } },
    }
    if (withFallback) {
      params.betas = ['server-side-fallback-2026-07-01']
      params.fallbacks = 'default'
    }

    let message: Anthropic.Beta.Messages.BetaMessage
    try {
      message = await client.beta.messages.create(params)
    } catch (error) {
      // APIError cobre também falha de conexão e timeout.
      if (error instanceof Anthropic.APIError) throw new LlmUnavailableError(error.status)
      throw error
    }

    const toolCalls: LlmToolCall[] = []
    let text = ''
    for (const block of message.content) {
      if (block.type === 'tool_use') toolCalls.push({ id: block.id, name: block.name, input: block.input })
      else if (block.type === 'text') text += block.text
    }

    return {
      stopReason: message.stop_reason,
      text,
      toolCalls,
      assistantContent: message.content,
      usage: { inputTokens: message.usage.input_tokens, outputTokens: message.usage.output_tokens },
    }
  }
}

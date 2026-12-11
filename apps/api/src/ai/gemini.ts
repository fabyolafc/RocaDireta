import { randomUUID } from 'node:crypto'

import type Anthropic from '@anthropic-ai/sdk'
import { z } from 'zod'

import { LlmUnavailableError, type LlmClient, type LlmToolCall } from './llm.js'

type BetaContentBlockParam = Anthropic.Beta.Messages.BetaContentBlockParam
type BetaMessageParam = Anthropic.Beta.Messages.BetaMessageParam

/**
 * Adaptador do Google Gemini (API REST `generateContent`) para a porta
 * `LlmClient`. O loop do agente continua falando no formato de mensagens da
 * Anthropic; aqui ele é traduzido para o formato do Gemini e de volta.
 *
 * Sem SDK: usa o `fetch` nativo do Node, com timeout, e valida a resposta com
 * Zod (saída do provedor é entrada não confiável).
 */

const GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta'

/** Motivos de parada que significam "o provedor recusou / bloqueou". */
const REFUSAL_FINISH_REASONS = new Set([
  'SAFETY',
  'RECITATION',
  'BLOCKLIST',
  'PROHIBITED_CONTENT',
  'SPII',
  'IMAGE_SAFETY',
])

/** IDs que nós geramos quando o Gemini não manda um para a chamada de função. */
const LOCAL_ID_PREFIX = 'rd-call-'

// looseObject preserva campos desconhecidos (ex.: thoughtSignature), que
// precisam voltar intactos ao Gemini no turno seguinte.
const partSchema = z.looseObject({
  text: z.string().optional(),
  thought: z.boolean().optional(),
  functionCall: z
    .looseObject({
      name: z.string(),
      args: z.record(z.string(), z.unknown()).optional(),
      id: z.string().optional(),
    })
    .optional(),
})

type GeminiPart = z.infer<typeof partSchema>

const responseSchema = z.object({
  candidates: z
    .array(
      z.object({
        content: z.object({ parts: z.array(partSchema).optional() }).optional(),
        finishReason: z.string().optional(),
      }),
    )
    .optional(),
  promptFeedback: z.object({ blockReason: z.string().optional() }).optional(),
  usageMetadata: z
    .object({
      promptTokenCount: z.number().optional(),
      candidatesTokenCount: z.number().optional(),
      thoughtsTokenCount: z.number().optional(),
    })
    .optional(),
})

interface GeminiContent {
  role: 'user' | 'model'
  parts: Record<string, unknown>[]
}

export interface GeminiLlmOptions {
  apiKey: string
  model: string
  timeoutMs: number
  /** Injetável nos testes; por padrão, o fetch global. */
  fetchImpl?: typeof fetch
}

/**
 * O Gemini não aceita, de forma estável em todos os modelos, ferramentas e
 * resposta em JSON Schema na mesma chamada. Então o formato final vai como
 * instrução, e `parseFinal` do agente valida o JSON (inválido → SAIDA_INVALIDA).
 */
function finalFormatInstruction(outputSchema: Record<string, unknown>): string {
  return (
    '## Formato técnico da resposta final\n\n' +
    'Quando não precisar de mais ferramentas, responda SOMENTE com um objeto JSON válido, ' +
    'sem texto antes ou depois e sem bloco de código, seguindo este JSON Schema:\n' +
    JSON.stringify(outputSchema)
  )
}

/** Remove uma cerca ```json ... ``` em volta do texto, se houver. */
export function stripCodeFence(text: string): string {
  const trimmed = text.trim()
  const match = /^```(?:json)?\s*\n?([\s\S]*?)\n?```$/i.exec(trimmed)
  return match ? match[1]!.trim() : trimmed
}

/** O Gemini exige um objeto em functionResponse.response. */
function toFunctionResponse(content: unknown, isError: boolean): Record<string, unknown> {
  let value: unknown = content
  if (Array.isArray(content)) {
    value = content
      .map((block: unknown) =>
        typeof block === 'object' && block !== null && 'text' in block && typeof block.text === 'string' ? block.text : '',
      )
      .join('')
  }
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value)
    } catch {
      // Texto puro: vai como está.
    }
  }
  if (isError) return { error: value }
  return isRecord(value) ? value : { result: value }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function createGeminiLlm({ apiKey, model, timeoutMs, fetchImpl = fetch }: GeminiLlmOptions): LlmClient {
  const modelId = model.replace(/^models\//, '')
  const url = `${GEMINI_BASE_URL}/models/${encodeURIComponent(modelId)}:generateContent`

  // As partes originais de cada turno do modelo (com thoughtSignature) ficam
  // associadas ao array `assistantContent` que devolvemos; o agente devolve
  // esse mesmo array no histórico, e aqui recuperamos as partes intactas.
  const rawPartsByContent = new WeakMap<object, GeminiPart[]>()

  function toContents(messages: BetaMessageParam[]): GeminiContent[] {
    const toolNameById = new Map<string, string>()
    const contents: GeminiContent[] = []

    for (const message of messages) {
      // O agente só usa user/assistant; o papel "system" do SDK não tem par no Gemini.
      if (message.role === 'system') throw new Error('Mensagem com papel "system" não é suportada pelo adaptador Gemini.')
      const blocks: BetaContentBlockParam[] =
        typeof message.content === 'string' ? [{ type: 'text', text: message.content }] : message.content

      if (message.role === 'assistant') {
        for (const block of blocks) {
          if (block.type === 'tool_use') toolNameById.set(block.id, block.name)
        }
        const raw = typeof message.content === 'string' ? undefined : rawPartsByContent.get(message.content)
        if (raw) {
          contents.push({ role: 'model', parts: raw })
          continue
        }
        const parts: Record<string, unknown>[] = []
        for (const block of blocks) {
          if (block.type === 'text') parts.push({ text: block.text })
          else if (block.type === 'tool_use') parts.push({ functionCall: { name: block.name, args: block.input } })
        }
        contents.push({ role: 'model', parts })
        continue
      }

      const parts: Record<string, unknown>[] = []
      for (const block of blocks) {
        if (block.type === 'text') {
          parts.push({ text: block.text })
        } else if (block.type === 'tool_result') {
          const functionResponse: Record<string, unknown> = {
            name: toolNameById.get(block.tool_use_id) ?? 'ferramenta_desconhecida',
            response: toFunctionResponse(block.content, block.is_error === true),
          }
          if (!block.tool_use_id.startsWith(LOCAL_ID_PREFIX)) functionResponse.id = block.tool_use_id
          parts.push({ functionResponse })
        }
      }
      contents.push({ role: 'user', parts })
    }
    return contents
  }

  return async (request) => {
    const body = {
      systemInstruction: { parts: [{ text: `${request.system}\n\n${finalFormatInstruction(request.outputSchema)}` }] },
      contents: toContents(request.messages),
      tools: [
        {
          functionDeclarations: request.tools.map((tool) => ({
            name: tool.name,
            description: tool.description,
            parametersJsonSchema: tool.input_schema,
          })),
        },
      ],
      generationConfig: { maxOutputTokens: 8192 },
    }

    let json: unknown
    try {
      // A chave vai no cabeçalho, nunca na URL (URLs acabam em logs).
      const response = await fetchImpl(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
      })
      if (!response.ok) throw new LlmUnavailableError(response.status)
      json = await response.json()
    } catch (error) {
      if (error instanceof LlmUnavailableError) throw error
      // Falha de rede, timeout ou corpo que não é JSON.
      throw new LlmUnavailableError(undefined)
    }

    const parsed = responseSchema.safeParse(json)
    if (!parsed.success) throw new LlmUnavailableError(undefined)
    const data = parsed.data

    const usage = {
      inputTokens: data.usageMetadata?.promptTokenCount ?? 0,
      outputTokens: (data.usageMetadata?.candidatesTokenCount ?? 0) + (data.usageMetadata?.thoughtsTokenCount ?? 0),
    }

    const candidate = data.candidates?.[0]
    if (!candidate) {
      // Sem candidato: o pedido foi bloqueado antes de gerar qualquer coisa.
      const blocked = data.promptFeedback?.blockReason !== undefined
      return { stopReason: blocked ? 'refusal' : 'end_turn', text: '', toolCalls: [], assistantContent: [], usage }
    }

    const parts = candidate.content?.parts ?? []
    const toolCalls: LlmToolCall[] = []
    const assistantContent: BetaContentBlockParam[] = []
    let text = ''

    for (const part of parts) {
      if (part.functionCall) {
        const id = part.functionCall.id ?? `${LOCAL_ID_PREFIX}${randomUUID()}`
        const input = part.functionCall.args ?? {}
        toolCalls.push({ id, name: part.functionCall.name, input })
        assistantContent.push({ type: 'tool_use', id, name: part.functionCall.name, input })
      } else if (typeof part.text === 'string' && part.thought !== true) {
        text += part.text
        assistantContent.push({ type: 'text', text: part.text })
      }
    }
    rawPartsByContent.set(assistantContent, parts)

    const finishReason = candidate.finishReason ?? ''
    let stopReason: string
    if (REFUSAL_FINISH_REASONS.has(finishReason)) stopReason = 'refusal'
    else if (finishReason === 'MAX_TOKENS') stopReason = 'max_tokens'
    else if (toolCalls.length > 0) stopReason = 'tool_use'
    else stopReason = 'end_turn'

    return {
      stopReason,
      text: toolCalls.length > 0 ? text : stripCodeFence(text),
      toolCalls,
      assistantContent,
      usage,
    }
  }
}

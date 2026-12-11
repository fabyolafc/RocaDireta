import type { LlmClient, LlmRequest, LlmToolCall, LlmTurn } from '../src/ai/llm.js'

const usage = { inputTokens: 100, outputTokens: 20 }

/** Turno final: o JSON estruturado como o modelo devolveria. */
export function finalTurn(answer: unknown): LlmTurn {
  const text = typeof answer === 'string' ? answer : JSON.stringify(answer)
  return { stopReason: 'end_turn', text, toolCalls: [], assistantContent: [{ type: 'text', text }], usage }
}

let nextId = 0

/** Turno em que o modelo pede ferramentas. */
export function toolTurn(...calls: Omit<LlmToolCall, 'id'>[]): LlmTurn {
  const withIds = calls.map((call) => ({ ...call, id: `toolu_${++nextId}` }))
  return {
    stopReason: 'tool_use',
    text: '',
    toolCalls: withIds,
    assistantContent: withIds.map((c) => ({ type: 'tool_use' as const, id: c.id, name: c.name, input: c.input })),
    usage,
  }
}

type Step = LlmTurn | ((request: LlmRequest) => LlmTurn)

/**
 * LLM roteirizado: devolve os turnos na ordem dada e guarda cada pedido.
 * Uma cópia profunda dos pedidos é guardada porque o loop reaproveita o array.
 */
export function scriptedLlm(steps: Step[] | ((request: LlmRequest, call: number) => LlmTurn)) {
  const requests: LlmRequest[] = []
  const llm: LlmClient = async (request) => {
    requests.push(structuredClone(request))
    const call = requests.length
    if (typeof steps === 'function') return steps(request, call)
    const step = steps[call - 1]
    if (!step) throw new Error(`LLM roteirizado sem turno ${call}`)
    return typeof step === 'function' ? step(request) : step
  }
  return { llm, requests }
}

/** Resultados de ferramenta do último pedido, já com o JSON decodificado. */
export function lastToolResults(request: LlmRequest) {
  const last = request.messages[request.messages.length - 1]
  if (!last?.content || typeof last.content === 'string') return []
  return last.content.flatMap((block) =>
    block.type === 'tool_result'
      ? [{ isError: block.is_error === true, data: JSON.parse(String(block.content)) as Record<string, unknown> }]
      : [],
  )
}

import { randomUUID } from 'node:crypto'

import type Anthropic from '@anthropic-ai/sdk'
import { ZodError } from 'zod'

import type { UserRepository } from '../repositories/userRepository.js'
import type { DemandService } from '../services/demandService.js'
import type { ProductService } from '../services/productService.js'
import type { AuthContext } from '../types/auth.js'
import { AppError } from '../utils/errors.js'
import type { LlmClient, LlmToolCall } from './llm.js'
import type { Prompt } from './prompt.js'
import { finalAnswerJsonSchema, finalAnswerSchema } from './schemas.js'
import type { AgentTool, SeenEntity, ToolContext } from './tools.js'

/**
 * Limite de idas e voltas com o modelo por pergunta. Uma pergunta típica usa
 * 2 ou 3 (buscar → comparar → responder); o teto impede loops caros.
 */
export const MAX_ITER = 6

export type StopKind = 'RESPOSTA' | 'LIMITE_ITERACOES' | 'RECUSA' | 'SAIDA_INVALIDA'

export interface AssistantItem {
  tipo: 'PRODUTO' | 'DEMANDA'
  id: string
  titulo: string
  motivo: string
}

export interface AssistantResult {
  resposta: string
  itens: AssistantItem[]
  foraDoEscopo: boolean
  ferramentasUsadas: string[]
  encerramento: StopKind
  iteracoes: number
}

/** Evento estruturado de log. Nunca inclui a pergunta, a chave ou dados pessoais. */
export type AgentLogger = (event: Record<string, unknown>) => void

export const consoleAgentLogger: AgentLogger = (event) => {
  // eslint-disable-next-line no-console
  console.log(JSON.stringify(event))
}

export interface AssistantDeps {
  llm: LlmClient
  tools: readonly AgentTool[]
  prompt: Prompt
  products: ProductService
  demands: DemandService
  users: UserRepository
  today: () => string
  logger?: AgentLogger
}

const ROLE_LABELS: Record<AuthContext['role'], string> = {
  PRODUCER: 'produtor',
  BUYER: 'comprador',
  ADMIN: 'administrador',
}

const FALLBACK_TEXT: Record<Exclude<StopKind, 'RESPOSTA'>, string> = {
  LIMITE_ITERACOES:
    'Não consegui concluir a busca desta vez. Tente uma pergunta mais direta, por exemplo com o nome do produto e a cidade.',
  RECUSA: 'Não posso ajudar com esse pedido. Posso buscar produtos, demandas ou comparar ofertas no RoçaDireta.',
  SAIDA_INVALIDA: 'Não consegui montar uma resposta agora. Tente perguntar de outro jeito.',
}

/** Converte qualquer falha de ferramenta em dado para o modelo (o loop não quebra). */
function toolErrorData(error: unknown): { erro: string; mensagem: string; detalhes?: unknown } {
  if (error instanceof ZodError) {
    return {
      erro: 'ENTRADA_INVALIDA',
      mensagem: 'Parâmetros inválidos para esta ferramenta. Corrija e tente de novo.',
      detalhes: error.issues.map((issue) => ({ campo: issue.path.join('.'), problema: issue.message })),
    }
  }
  if (error instanceof AppError) return { erro: error.code, mensagem: error.message }
  return { erro: 'FALHA_INTERNA', mensagem: 'A ferramenta falhou. Responda com o que já tem ou diga que não foi possível.' }
}

const MAX_LOGGED_IDS = 10

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Resumo do resultado de uma ferramenta para o log: só números, booleanos e
 * IDs. Listas viram quantidade + até 10 IDs; objetos com `id` viram só o `id`.
 * Texto (nomes, descrições, observações, motivos) nunca entra: pode ter dado
 * pessoal ou conteúdo plantado por outro usuário.
 */
export function summarizeToolResult(data: unknown): Record<string, unknown> | undefined {
  if (!isRecord(data)) return undefined
  const summary: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(data)) {
    if (typeof value === 'number' || typeof value === 'boolean') {
      summary[key] = value
    } else if (Array.isArray(value)) {
      const ids = value
        .map((item) => (isRecord(item) && typeof item.id === 'string' ? item.id : undefined))
        .filter((id): id is string => id !== undefined)
        .slice(0, MAX_LOGGED_IDS)
      summary[key] = ids.length > 0 ? { quantidade: value.length, ids } : { quantidade: value.length }
    } else if (isRecord(value) && typeof value.id === 'string') {
      summary[key] = { id: value.id }
    }
  }
  return summary
}

export function createAssistant(deps: AssistantDeps) {
  const log = deps.logger ?? consoleAgentLogger
  const toolsByName = new Map(deps.tools.map((tool) => [tool.definition.name, tool]))
  const definitions = deps.tools.map((tool) => tool.definition)

  async function contextText(auth: AuthContext): Promise<string> {
    const user = await deps.users.findById(auth.userId)
    const place = user ? `${user.city}-${user.state}` : 'não informada'
    // Contexto mínimo: papel, cidade/UF e data. Sem nome, e-mail ou telefone.
    return `Contexto do sistema: a pessoa é ${ROLE_LABELS[auth.role]}; cidade declarada: ${place}; hoje é ${deps.today()}.`
  }

  async function runTool(
    call: LlmToolCall,
    ctx: ToolContext,
    meta: { requestId: string; iteracao: number },
  ): Promise<Anthropic.Beta.Messages.BetaToolResultBlockParam> {
    const started = Date.now()
    const tool = toolsByName.get(call.name)
    let ok = false
    let data: unknown
    let errorCode: string | undefined
    try {
      if (!tool) throw new AppError(404, 'NOT_FOUND', `Ferramenta "${call.name}" não existe.`)
      data = await tool.run(call.input, ctx)
      ok = true
    } catch (error) {
      const errorData = toolErrorData(error)
      errorCode = errorData.erro
      data = errorData
      if (!(error instanceof ZodError) && !(error instanceof AppError)) {
        log({ evento: 'ai.tool_crash', ...meta, ferramenta: call.name, erro: error instanceof Error ? error.name : 'desconhecido' })
      }
    }
    log({
      evento: 'ai.tool_call',
      ...meta,
      ferramenta: call.name,
      ok,
      duracaoMs: Date.now() - started,
      // Entrada só quando válida: termos de busca e IDs, nunca texto livre longo.
      entrada: ok ? call.input : undefined,
      // Resultado resumido (contagens, pontuação e IDs), nunca o texto devolvido.
      resultado: ok ? summarizeToolResult(data) : undefined,
      erro: errorCode,
    })
    return { type: 'tool_result', tool_use_id: call.id, content: JSON.stringify(data), is_error: !ok }
  }

  function answered(
    iteracoes: number,
    used: string[],
    answer: { resposta: string; itens: AssistantItem[]; foraDoEscopo: boolean },
  ): AssistantResult {
    return { ...answer, ferramentasUsadas: [...new Set(used)], encerramento: 'RESPOSTA', iteracoes }
  }

  function stopped(kind: Exclude<StopKind, 'RESPOSTA'>, iteracoes: number, used: string[]): AssistantResult {
    return {
      resposta: FALLBACK_TEXT[kind],
      itens: [],
      foraDoEscopo: false,
      ferramentasUsadas: [...new Set(used)],
      encerramento: kind,
      iteracoes,
    }
  }

  /** Tokens somados de todas as chamadas ao modelo numa pergunta. */
  interface RunTotals {
    chamadasAoModelo: number
    tokensEntrada: number
    tokensSaida: number
  }

  return {
    /** Responde e registra o total da execução (duração e tokens), mesmo se falhar. */
    async ask(auth: AuthContext, question: string): Promise<AssistantResult> {
      const requestId = randomUUID()
      const started = Date.now()
      const totals: RunTotals = { chamadasAoModelo: 0, tokensEntrada: 0, tokensSaida: 0 }
      let encerramento: StopKind | 'ERRO' = 'ERRO'
      try {
        const result = await run(auth, question, requestId, totals)
        encerramento = result.encerramento
        return result
      } finally {
        log({ evento: 'ai.end', requestId, encerramento, duracaoMs: Date.now() - started, ...totals })
      }
    },
  }

  async function run(
    auth: AuthContext,
    question: string,
    requestId: string,
    totals: RunTotals,
  ): Promise<AssistantResult> {
    const seen = new Map<string, SeenEntity>()
    const ctx: ToolContext = { auth, products: deps.products, demands: deps.demands, seen }
    const used: string[] = []
    const messages: Anthropic.Beta.Messages.BetaMessageParam[] = [
      {
        role: 'user',
        content: [
          { type: 'text', text: await contextText(auth) },
          { type: 'text', text: question },
        ],
      },
    ]

    log({ evento: 'ai.start', requestId, prompt: deps.prompt.version, papel: auth.role })

    for (let iteracao = 1; iteracao <= MAX_ITER; iteracao++) {
      const turn = await deps.llm({
        system: deps.prompt.text,
        messages,
        tools: definitions,
        outputSchema: finalAnswerJsonSchema,
      })
      totals.chamadasAoModelo += 1
      totals.tokensEntrada += turn.usage.inputTokens
      totals.tokensSaida += turn.usage.outputTokens
      log({
        evento: 'ai.turn',
        requestId,
        iteracao,
        stopReason: turn.stopReason,
        ferramentasPedidas: turn.toolCalls.map((c) => c.name),
        tokensEntrada: turn.usage.inputTokens,
        tokensSaida: turn.usage.outputTokens,
      })

      if (turn.stopReason === 'refusal') return stopped('RECUSA', iteracao, used)
      // Saída cortada: nunca executar ferramenta com entrada truncada.
      if (turn.stopReason === 'max_tokens') return stopped('SAIDA_INVALIDA', iteracao, used)

      if (turn.toolCalls.length === 0) {
        const result = parseFinal(turn.text, seen)
        if (!result) {
          log({ evento: 'ai.invalid_output', requestId, iteracao })
          return stopped('SAIDA_INVALIDA', iteracao, used)
        }
        if (result.descartados > 0) log({ evento: 'ai.items_dropped', requestId, quantidade: result.descartados })
        return answered(iteracao, used, result.answer)
      }

      messages.push({ role: 'assistant', content: turn.assistantContent })
      const results = await Promise.all(
        turn.toolCalls.map((call) => {
          used.push(call.name)
          return runTool(call, ctx, { requestId, iteracao })
        }),
      )
      // Todos os resultados do turno numa única mensagem.
      messages.push({ role: 'user', content: results })
    }

    log({ evento: 'ai.max_iter', requestId, maxIter: MAX_ITER })
    return stopped('LIMITE_ITERACOES', MAX_ITER, used)
  }
}

/**
 * Valida a resposta final e descarta itens cujo ID não saiu de nenhuma
 * ferramenta nesta conversa (o modelo não pode "inventar" produto ou demanda).
 * O título exibido vem do registro, não do modelo.
 */
/** Um único bloco ```json ... ``` (ou ``` sem linguagem), com o que vier em volta. */
const FENCED_JSON = /^[^`]{0,20}```(?:json)?[ \t]*\r?\n([\s\S]*?)\r?\n?```\s*$/
/** Objeto JSON com até 20 caracteres soltos antes (ex.: o "." que o Gemini às vezes põe). */
const PREFIXED_JSON = /^[^{`]{1,20}(\{[\s\S]*\})$/

/**
 * Lê o JSON da resposta final. Alguns modelos (o Gemini, sem structured output
 * junto com ferramentas) às vezes cercam o JSON com um bloco de código Markdown
 * ou põem um caractere solto antes dele. Aceita só estes formatos: JSON puro,
 * JSON com no máximo 20 caracteres antes, ou um único bloco no fim da resposta
 * com no máximo 20 caracteres antes. O conteúdo continua passando pelo schema;
 * texto livre com JSON no meio não é aceito.
 */
export function parseJsonText(text: string): unknown {
  const trimmed = text.trim()
  const candidates = [trimmed, FENCED_JSON.exec(trimmed)?.[1], PREFIXED_JSON.exec(trimmed)?.[1]]
  for (const candidate of candidates) {
    if (candidate === undefined) continue
    try {
      return JSON.parse(candidate)
    } catch {
      // tenta o próximo formato
    }
  }
  return undefined
}

export function parseFinal(
  text: string,
  seen: Map<string, SeenEntity>,
): { answer: { resposta: string; itens: AssistantItem[]; foraDoEscopo: boolean }; descartados: number } | null {
  const json = parseJsonText(text)
  if (json === undefined) return null
  const parsed = finalAnswerSchema.safeParse(json)
  if (!parsed.success) return null

  const { resposta, itens, foraDoEscopo } = parsed.data
  const kept: AssistantItem[] = []
  for (const item of foraDoEscopo ? [] : itens) {
    const entity = seen.get(item.id)
    if (!entity || entity.tipo !== item.tipo || kept.some((k) => k.id === item.id)) continue
    kept.push({ tipo: item.tipo, id: item.id, titulo: entity.titulo, motivo: item.motivo })
  }
  return { answer: { resposta, itens: kept, foraDoEscopo }, descartados: itens.length - kept.length }
}

export type Assistant = ReturnType<typeof createAssistant>

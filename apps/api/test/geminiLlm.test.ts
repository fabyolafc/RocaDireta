import { describe, expect, it } from 'vitest'

import { createGeminiLlm, stripCodeFence } from '../src/ai/gemini.js'
import { LlmUnavailableError } from '../src/ai/llm.js'
import { createLlmFromConfig } from '../src/ai/provider.js'
import { finalAnswerJsonSchema } from '../src/ai/schemas.js'
import { createAssistantWorld } from './aiWorld.js'

interface CapturedCall {
  url: string
  headers: Record<string, string>
  body: {
    systemInstruction: { parts: { text: string }[] }
    contents: { role: string; parts: Record<string, unknown>[] }[]
    tools: { functionDeclarations: { name: string; parametersJsonSchema: unknown }[] }[]
  }
}

/** fetch falso: devolve as respostas roteirizadas em ordem e guarda o que foi enviado. */
function fakeFetch(responses: (() => Response)[]) {
  const calls: CapturedCall[] = []
  const impl: typeof fetch = async (input, init) => {
    const next = responses[calls.length]
    calls.push({
      url: String(input),
      headers: Object.fromEntries(new Headers(init?.headers).entries()),
      body: JSON.parse(String(init?.body)),
    })
    if (!next) throw new Error('fetch chamado mais vezes que o roteiro')
    return next()
  }
  return { impl, calls }
}

const json = (data: unknown, status = 200) => () =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } })

const geminiTurn = (parts: Record<string, unknown>[], finishReason = 'STOP') =>
  json({
    candidates: [{ content: { role: 'model', parts }, finishReason }],
    usageMetadata: { promptTokenCount: 100, candidatesTokenCount: 20, thoughtsTokenCount: 5 },
  })

const finalJson = (resposta: string, itens: unknown[] = []) => JSON.stringify({ resposta, itens, foraDoEscopo: false })

const baseRequest = {
  system: 'Você é o assistente.',
  messages: [{ role: 'user' as const, content: 'Oi' }],
  tools: [],
  outputSchema: finalAnswerJsonSchema,
}

function geminiLlm(fetchImpl: typeof fetch) {
  return createGeminiLlm({ apiKey: 'chave-de-teste', model: 'gemini-teste', timeoutMs: 5000, fetchImpl })
}

describe('adaptador Gemini', () => {
  it('roda o loop do agente: ferramenta, resultado de volta com thoughtSignature e resposta validada', async () => {
    let demandId = ''
    const { impl, calls } = fakeFetch([
      geminiTurn([
        {
          functionCall: { name: 'buscar_demandas_abertas', args: { texto: 'tomate', uf: 'MG' } },
          thoughtSignature: 'assinatura-opaca',
        },
      ]),
      () => geminiTurn([{ text: '```json\n' + finalJson('Achei tomate.', [{ tipo: 'DEMANDA', id: demandId, motivo: 'Pede 40 kg.' }]) + '\n```' }])(),
    ])
    const world = await createAssistantWorld({ llm: geminiLlm(impl), logger: () => {} })
    demandId = world.ids.tomatoDemand

    const result = await world.assistant.ask(world.auth.producer, 'Quem quer tomate em MG?')

    expect(result.encerramento).toBe('RESPOSTA')
    expect(result.ferramentasUsadas).toEqual(['buscar_demandas_abertas'])
    expect(result.itens).toEqual([{ tipo: 'DEMANDA', id: demandId, titulo: 'Tomate', motivo: 'Pede 40 kg.' }])

    // Chave no cabeçalho, nunca na URL.
    expect(calls[0]!.url).toBe('https://generativelanguage.googleapis.com/v1beta/models/gemini-teste:generateContent')
    expect(calls[0]!.url).not.toContain('chave-de-teste')
    expect(calls[0]!.headers['x-goog-api-key']).toBe('chave-de-teste')

    // Ferramentas e formato final vão no pedido.
    const declared = calls[0]!.body.tools[0]!.functionDeclarations.map((d) => d.name)
    expect(declared).toContain('buscar_demandas_abertas')
    expect(calls[0]!.body.systemInstruction.parts[0]!.text).toContain('"foraDoEscopo"')

    // No 2º turno, a parte do modelo volta intacta (com a assinatura) e o
    // resultado da ferramenta vai como functionResponse com o nome certo.
    const [, modelTurn, toolTurn] = calls[1]!.body.contents
    expect(modelTurn).toEqual({
      role: 'model',
      parts: [
        {
          functionCall: { name: 'buscar_demandas_abertas', args: { texto: 'tomate', uf: 'MG' } },
          thoughtSignature: 'assinatura-opaca',
        },
      ],
    })
    const functionResponse = toolTurn!.parts[0]!.functionResponse as { name: string; id?: string; response: { demandas: unknown[] } }
    expect(toolTurn!.role).toBe('user')
    expect(functionResponse.name).toBe('buscar_demandas_abertas')
    expect(functionResponse.id).toBeUndefined() // ID local não é enviado ao Gemini
    expect(Array.isArray(functionResponse.response.demandas)).toBe(true)
  })

  it('devolve o id da chamada quando o Gemini manda um', async () => {
    const { impl, calls } = fakeFetch([
      geminiTurn([{ functionCall: { id: 'g-123', name: 'listar_meus_produtos', args: {} } }]),
      geminiTurn([{ text: finalJson('Pronto.') }]),
    ])
    const world = await createAssistantWorld({ llm: geminiLlm(impl), logger: () => {} })

    const result = await world.assistant.ask(world.auth.producer, 'Quais são meus produtos?')

    expect(result.encerramento).toBe('RESPOSTA')
    const toolTurn = calls[1]!.body.contents[2]!
    const functionResponse = toolTurn.parts[0]!.functionResponse as { id: string; name: string; response: Record<string, unknown> }
    expect(functionResponse).toMatchObject({ id: 'g-123', name: 'listar_meus_produtos' })
    // A ferramenta rodou de verdade (não é um erro de ferramenta inexistente).
    expect(functionResponse.response.error).toBeUndefined()
  })

  it('ignora partes de pensamento no texto e soma tokens de pensamento na saída', async () => {
    const { impl } = fakeFetch([geminiTurn([{ text: 'rascunho interno', thought: true }, { text: finalJson('Oi!') }])])

    const turn = await geminiLlm(impl)(baseRequest)

    expect(turn.stopReason).toBe('end_turn')
    expect(JSON.parse(turn.text)).toEqual({ resposta: 'Oi!', itens: [], foraDoEscopo: false })
    expect(turn.usage).toEqual({ inputTokens: 100, outputTokens: 25 })
  })

  it('bloqueio de segurança vira recusa, e o agente responde RECUSA', async () => {
    const { impl } = fakeFetch([geminiTurn([], 'SAFETY')])
    const world = await createAssistantWorld({ llm: geminiLlm(impl), logger: () => {} })

    const result = await world.assistant.ask(world.auth.buyer, 'algo bloqueado')

    expect(result.encerramento).toBe('RECUSA')
  })

  it('pedido bloqueado sem candidato vira recusa', async () => {
    const { impl } = fakeFetch([json({ promptFeedback: { blockReason: 'SAFETY' } })])

    const turn = await geminiLlm(impl)(baseRequest)

    expect(turn.stopReason).toBe('refusal')
    expect(turn.toolCalls).toEqual([])
  })

  it('resposta cortada por tamanho vira max_tokens, mesmo com chamada de ferramenta', async () => {
    const { impl } = fakeFetch([geminiTurn([{ functionCall: { name: 'listar_meus_produtos', args: {} } }], 'MAX_TOKENS')])

    const turn = await geminiLlm(impl)(baseRequest)

    expect(turn.stopReason).toBe('max_tokens')
  })

  it('texto que não é JSON chega ao agente como SAIDA_INVALIDA, sem quebrar', async () => {
    const { impl } = fakeFetch([geminiTurn([{ text: 'Claro! Aqui está sua resposta em texto livre.' }])])
    const world = await createAssistantWorld({ llm: geminiLlm(impl), logger: () => {} })

    const result = await world.assistant.ask(world.auth.buyer, 'Tem tomate?')

    expect(result.encerramento).toBe('SAIDA_INVALIDA')
  })

  it('erro HTTP (ex.: cota do plano grátis) vira LlmUnavailableError com o status', async () => {
    const { impl } = fakeFetch([json({ error: { message: 'quota' } }, 429)])

    await expect(geminiLlm(impl)(baseRequest)).rejects.toMatchObject({ name: 'LlmUnavailableError', status: 429 })
  })

  it('falha de rede e resposta fora do formato viram LlmUnavailableError', async () => {
    const offline: typeof fetch = async () => {
      throw new TypeError('fetch failed')
    }
    await expect(geminiLlm(offline)(baseRequest)).rejects.toBeInstanceOf(LlmUnavailableError)

    const { impl } = fakeFetch([json({ candidates: 'não é lista' })])
    await expect(geminiLlm(impl)(baseRequest)).rejects.toBeInstanceOf(LlmUnavailableError)
  })
})

describe('stripCodeFence', () => {
  it('remove cerca de código e mantém texto sem cerca', () => {
    expect(stripCodeFence('```json\n{"a":1}\n```')).toBe('{"a":1}')
    expect(stripCodeFence('```\n{"a":1}```')).toBe('{"a":1}')
    expect(stripCodeFence('  {"a":1}  ')).toBe('{"a":1}')
  })
})

describe('createLlmFromConfig', () => {
  const base = { timeoutMs: 1000, effort: 'low' as const }

  it('desliga o assistente sem provedor, modelo ou chave', () => {
    expect(createLlmFromConfig({ ...base, provider: 'gemini', model: 'm' })).toBeNull()
    expect(createLlmFromConfig({ ...base, provider: 'gemini', apiKey: 'k' })).toBeNull()
    expect(createLlmFromConfig({ ...base, model: 'm', apiKey: 'k' })).toBeNull()
  })

  it('liga com gemini ou anthropic configurados', () => {
    expect(createLlmFromConfig({ ...base, provider: 'gemini', model: 'm', apiKey: 'k' })).toBeTypeOf('function')
    expect(createLlmFromConfig({ ...base, provider: 'anthropic', model: 'm', apiKey: 'k' })).toBeTypeOf('function')
  })
})

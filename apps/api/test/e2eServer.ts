/**
 * API para os testes e2e (Playwright): o app real (rotas, serviços, regras),
 * mas com repositórios em memória e um LLM roteirizado. Assim o e2e roda no CI
 * sem banco, sem rede e sem gastar tokens. Os dados começam vazios a cada
 * subida; cada teste cria o que precisa.
 *
 *   npm run e2e:server -w api   (porta 3334, front em :5175)
 */
import express from 'express'

import type { LlmClient } from '../src/ai/llm.js'
import { createApp } from '../src/app.js'
import { todayIso } from '../src/utils/date.js'
import { createTokenService } from '../src/utils/token.js'
import { CATEGORIES, TEST_SECRET, createInMemoryProductRepository, createInMemoryUserRepository } from './helpers.js'
import { createInMemoryDemandRepository } from './inMemoryDemands.js'
import { createInMemoryConversationRepository } from './inMemoryConversations.js'
import { createInMemoryMessageRepository } from './inMemoryMessages.js'
import { createInMemoryOrderRepository } from './inMemoryOrders.js'
import { createInMemoryAccountRepository } from './inMemoryAccount.js'
import { createInMemoryFavoriteRepository, createInMemoryReviewRepository } from './inMemoryReputation.js'
import { createInMemoryPasswordRepository, createMemoryMailer } from './inMemoryPasswords.js'
import { finalTurn, toolTurn } from './scriptedLlm.js'

const PORT = Number(process.env.E2E_API_PORT ?? 3334)
const WEB_ORIGIN = process.env.E2E_WEB_ORIGIN ?? 'http://localhost:5175'

/**
 * LLM falso e determinístico: no 1º turno pede buscar_produtos; no 2º
 * recomenda até 3 produtos que a ferramenta devolveu. Exercita o loop real,
 * a ferramenta real e a validação da resposta, só sem o modelo.
 */
const fakeLlm: LlmClient = async (request) => {
  const last = request.messages[request.messages.length - 1]
  const toolResult =
    last && typeof last.content !== 'string'
      ? last.content?.find((block) => block.type === 'tool_result')
      : undefined
  if (!toolResult || toolResult.type !== 'tool_result') {
    return toolTurn({ name: 'buscar_produtos', input: {} })
  }
  const data: unknown = JSON.parse(String(toolResult.content))
  const produtos: unknown[] =
    typeof data === 'object' && data !== null && 'produtos' in data && Array.isArray(data.produtos)
      ? data.produtos
      : []
  const itens = produtos.slice(0, 3).flatMap((p) =>
    typeof p === 'object' && p !== null && 'id' in p && typeof p.id === 'string'
      ? [{ tipo: 'PRODUTO', id: p.id, motivo: 'Disponível agora no catálogo.' }]
      : [],
  )
  return finalTurn({
    resposta: itens.length > 0 ? `Encontrei ${itens.length} produto(s) à venda.` : 'Não encontrei produtos à venda agora.',
    itens,
    foraDoEscopo: false,
  })
}

const users = createInMemoryUserRepository()
const products = createInMemoryProductRepository(users)
const demands = createInMemoryDemandRepository({ users, products, categories: Object.values(CATEGORIES) })
const orders = createInMemoryOrderRepository({ users, products, demands })
const conversations = createInMemoryConversationRepository({ users, products, messages: () => messages })
const messages = createInMemoryMessageRepository({ orders, conversations })
const favorites = createInMemoryFavoriteRepository(products)

// E-mails ficam em memória; o e2e lê o link de redefinição pela rota de teste abaixo.
const mailer = createMemoryMailer()

const app = createApp({
  webOrigin: WEB_ORIGIN,
  users,
  products,
  demands,
  orders,
  messages,
  conversations,
  reviews: createInMemoryReviewRepository(users),
  favorites,
  accounts: createInMemoryAccountRepository({ users, products, demands, orders, favorites }),
  checkDatabase: async () => undefined,
  tokens: createTokenService(TEST_SECRET, '1h'),
  passwords: createInMemoryPasswordRepository(users),
  mailer,
  today: todayIso,
  llm: fakeLlm,
  aiLogger: () => undefined,
  authRateLimit: 10_000,
})

// Rota só deste servidor de testes (nunca existe na API real): último e-mail
// enviado para um endereço, para o e2e seguir o link de redefinição.
const server = express()
server.get('/__test__/last-email', (req, res) => {
  const to = String(req.query.to ?? '')
  const message = mailer.sent.filter((m) => m.to === to).at(-1)
  if (message) res.json({ text: message.text })
  else res.status(404).json({ error: 'nenhum e-mail' })
})
server.use(app)

server.listen(PORT, () => {
  console.log(`API de e2e (memória, LLM roteirizado) na porta ${PORT}, aceitando ${WEB_ORIGIN}`)
})

import { z } from 'zod'

import { assistantRequestSchema } from '../ai/schemas.js'
import {
  changePasswordSchema, deleteAccountSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  updateMeSchema,
} from '../schemas/auth.js'
import { paginationSchema } from '../schemas/common.js'
import {
  createDemandSchema,
  createInterestSchema,
  demandSearchSchema,
  updateDemandSchema,
  updateInterestSchema,
} from '../schemas/demand.js'
import { sendMessageSchema } from '../schemas/message.js'
import { createOrderSchema, orderListSchema, notReceivedSchema, updateOrderStatusSchema } from '../schemas/order.js'
import { createProductSchema, productSearchSchema, updateProductSchema } from '../schemas/product.js'
import { reviewSchema } from '../schemas/reputation.js'

/**
 * Especificação OpenAPI 3.1 da API, servida em /openapi.json e no Swagger
 * (/docs). Corpos e filtros saem dos mesmos schemas Zod que validam as
 * requisições, então a documentação não se desencontra do código.
 */

type JsonSchema = Record<string, unknown>

/** Forma de entrada (o que o cliente envia), sem o regex longo de UUID. */
function toSchema(schema: z.ZodType): JsonSchema {
  const json: JsonSchema = z.toJSONSchema(schema, {
    io: 'input',
    unrepresentable: 'any',
    override: (ctx) => {
      if (ctx.jsonSchema.format === 'uuid') delete ctx.jsonSchema.pattern
    },
  })
  delete json.$schema
  return json
}

function jsonBody(schema: z.ZodType) {
  return { required: true, content: { 'application/json': { schema: toSchema(schema) } } }
}

const imageBody = {
  required: true,
  description: 'O próprio arquivo da foto (JPEG, PNG ou WebP, até 2 MB).',
  content: {
    'image/jpeg': { schema: { type: 'string', format: 'binary' } },
    'image/png': { schema: { type: 'string', format: 'binary' } },
    'image/webp': { schema: { type: 'string', format: 'binary' } },
  },
}

/** Cada campo de um z.object de query vira um parâmetro `in: query`. */
function queryParams(schema: z.ZodType) {
  const json = toSchema(schema)
  const properties = (json.properties ?? {}) as Record<string, JsonSchema>
  const required = new Set((json.required ?? []) as string[])
  return Object.entries(properties).map(([name, property]) => ({
    name,
    in: 'query',
    required: required.has(name) && !('default' in property),
    schema: property,
  }))
}

function pathParam(name: string, description = 'Identificador (UUID).') {
  return { name, in: 'path', required: true, description, schema: { type: 'string', format: 'uuid' } }
}

const idParam = pathParam('id')

function errorResponse(description: string) {
  return { description, content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } }
}

const errors = {
  validation: { '400': errorResponse('Dados inválidos (`VALIDATION_ERROR`).') },
  auth: { '401': errorResponse('Sem token ou token inválido/expirado.') },
  role: { '403': errorResponse('A conta não tem permissão para esta ação (papel errado ou ação da outra parte).') },
  notFound: { '404': errorResponse('Não encontrado, ou pertence a outra pessoa (a API não confirma que o ID existe).') },
  conflict: { '409': errorResponse('O estado atual não permite a operação (ex.: transição de status proibida).') },
  rateLimit: { '429': errorResponse('Limite de tentativas atingido (`RATE_LIMITED`).') },
}

function ok(description: string, status = '200') {
  return { [status]: { description } }
}

const secured = [{ bearerAuth: [] }]

interface OperationInput {
  tag: string
  summary: string
  description?: string
  auth?: boolean
  parameters?: unknown[]
  requestBody?: unknown
  responses: Record<string, unknown>
}

function op({ tag, summary, description, auth = false, parameters, requestBody, responses }: OperationInput) {
  return {
    tags: [tag],
    summary,
    ...(description ? { description } : {}),
    ...(auth ? { security: secured } : {}),
    ...(parameters ? { parameters } : {}),
    ...(requestBody ? { requestBody } : {}),
    responses: auth ? { ...responses, ...errors.auth } : responses,
  }
}

export function buildOpenApiSpec() {
  return {
    openapi: '3.1.0',
    info: {
      title: 'RoçaDireta API',
      version: '1.0.0',
      description: [
        'API do **RoçaDireta — Do produtor para quem compra.** Marketplace rural que liga produtores a',
        'consumidores, restaurantes e mercados, com oferta, demanda reversa, pedidos, chat e um assistente de IA.',
        '',
        '**Autenticação:** entre por `POST /auth/login` (ou cadastre-se em `POST /auth/register`), copie o',
        '`token` da resposta e use o botão **Authorize**. Ele vai no cabeçalho `Authorization: Bearer <token>`.',
        '',
        '**Convenções:** dinheiro e quantidade trafegam como texto decimal (`"12.50"`); datas de negócio em',
        '`AAAA-MM-DD`; erros sempre em `{ error: { code, message, details? } }`. Um recurso de outra pessoa',
        'responde 404, nunca 403.',
      ].join('\n'),
    },
    servers: [{ url: '/', description: 'Este servidor' }],
    tags: [
      { name: 'Sistema', description: 'Saúde da API' },
      { name: 'Autenticação', description: 'Cadastro, login e recuperação de senha' },
      { name: 'Usuário', description: 'Dados da própria conta' },
      { name: 'Catálogo', description: 'Categorias, produtos e fotos' },
      { name: 'Localidades', description: 'Cidades do IBGE por UF' },
      { name: 'Demandas', description: 'Pedidos de compra publicados por compradores' },
      { name: 'Ofertas', description: 'Respostas dos produtores às demandas' },
      { name: 'Pedidos', description: 'Pedidos, status e chat do pedido' },
      { name: 'Conversas', description: 'Dúvidas sobre um produto antes do pedido' },
      { name: 'Produtores', description: 'Perfil público do produtor e avaliações recebidas' },
      { name: 'Favoritos', description: 'Produtores salvos pelo comprador' },
      { name: 'Assistente', description: 'Assistente de IA (só consulta e sugere)' },
    ],
    components: {
      securitySchemes: {
        bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      },
      schemas: {
        Error: {
          type: 'object',
          required: ['error'],
          properties: {
            error: {
              type: 'object',
              required: ['code', 'message'],
              properties: {
                code: { type: 'string', examples: ['VALIDATION_ERROR'] },
                message: { type: 'string' },
                details: { type: 'array', items: { type: 'object' } },
              },
            },
          },
        },
      },
    },
    paths: {
      '/health': {
        get: op({ tag: 'Sistema', summary: 'Verifica se a API está no ar', responses: ok('`{ status, uptime, timestamp }`') }),
      },
      '/health/db': {
        get: op({
          tag: 'Sistema',
          summary: 'Verifica se o banco de dados responde',
          responses: { ...ok('`{ status, database }`'), '503': { description: 'O banco não respondeu.' } },
        }),
      },

      '/auth/register': {
        post: op({
          tag: 'Autenticação',
          summary: 'Cria uma conta de comprador ou produtor',
          requestBody: jsonBody(registerSchema),
          responses: { ...ok('Conta criada: `{ user, token }`.', '201'), ...errors.validation, ...errors.conflict, ...errors.rateLimit },
        }),
      },
      '/auth/login': {
        post: op({
          tag: 'Autenticação',
          summary: 'Entra com e-mail e senha',
          requestBody: jsonBody(loginSchema),
          responses: { ...ok('`{ user, token }`'), ...errors.validation, ...errors.auth, ...errors.rateLimit },
        }),
      },
      '/auth/forgot-password': {
        post: op({
          tag: 'Autenticação',
          summary: 'Pede o link de redefinição de senha por e-mail',
          description: 'Responde igual exista ou não a conta, para não revelar e-mails cadastrados.',
          requestBody: jsonBody(forgotPasswordSchema),
          responses: { ...ok('Pedido aceito.', '202'), ...errors.validation, ...errors.rateLimit, '503': errorResponse('Envio de e-mail não configurado.') },
        }),
      },
      '/auth/reset-password': {
        post: op({
          tag: 'Autenticação',
          summary: 'Define a senha nova com o token do link (uso único)',
          requestBody: jsonBody(resetPasswordSchema),
          responses: { ...ok('Senha alterada.'), ...errors.validation, ...errors.rateLimit },
          description: 'Link inválido, expirado ou já usado responde 400 (`INVALID_RESET_TOKEN`).',
        }),
      },

      '/users/me': {
        get: op({ tag: 'Usuário', summary: 'Dados da própria conta', auth: true, responses: ok('`{ user }`') }),
        patch: op({
          tag: 'Usuário',
          summary: 'Atualiza os próprios dados',
          auth: true,
          requestBody: jsonBody(updateMeSchema),
          responses: { ...ok('`{ user }`'), ...errors.validation },
        }),
        delete: op({
          tag: 'Usuário',
          summary: 'Exclui a própria conta (exige a senha; recusa com pedido em andamento)',
          auth: true,
          requestBody: jsonBody(deleteAccountSchema),
          responses: {
            '204': { description: 'Conta excluída: dados pessoais apagados ou anonimizados.' },
            ...errors.validation,
            ...errors.conflict,
            ...errors.rateLimit,
          },
        }),
      },
      '/users/me/export': {
        get: op({
          tag: 'Usuário',
          summary: 'Baixa uma cópia dos próprios dados em JSON (LGPD)',
          auth: true,
          responses: ok('Arquivo JSON com conta, perfil, anúncios, demandas, ofertas, pedidos, mensagens enviadas, avaliações e favoritos.'),
        }),
      },
      '/users/me/avatar': {
        put: op({ tag: 'Usuário', summary: 'Envia a foto de perfil', auth: true, requestBody: imageBody, responses: { ...ok('`{ user }`'), ...errors.validation } }),
        delete: op({ tag: 'Usuário', summary: 'Remove a foto de perfil', auth: true, responses: ok('`{ user }`') }),
      },
      '/users/me/password': {
        patch: op({
          tag: 'Usuário',
          summary: 'Troca a senha (exige a senha atual)',
          auth: true,
          requestBody: jsonBody(changePasswordSchema),
          responses: { '204': { description: 'Senha trocada.' }, ...errors.validation, ...errors.rateLimit },
        }),
      },
      '/avatars/{id}': {
        get: op({ tag: 'Usuário', summary: 'Arquivo de uma foto de perfil (público)', parameters: [idParam], responses: { ...ok('A imagem.'), ...errors.notFound } }),
      },

      '/categories': {
        get: op({ tag: 'Catálogo', summary: 'Lista as categorias', responses: ok('`{ items }`') }),
      },
      '/products': {
        get: op({
          tag: 'Catálogo',
          summary: 'Busca no catálogo público (só produtos ativos)',
          parameters: queryParams(productSearchSchema),
          responses: { ...ok('Página de resultados.'), ...errors.validation },
        }),
        post: op({
          tag: 'Catálogo',
          summary: 'Publica um produto (produtor)',
          auth: true,
          requestBody: jsonBody(createProductSchema),
          responses: { ...ok('`{ product }`', '201'), ...errors.validation, ...errors.role },
        }),
      },
      '/products/mine': {
        get: op({
          tag: 'Catálogo',
          summary: 'Produtos do produtor logado, inclusive inativos',
          auth: true,
          parameters: queryParams(paginationSchema),
          responses: { ...ok('Página de produtos.'), ...errors.role },
        }),
      },
      '/products/{id}': {
        get: op({
          tag: 'Catálogo',
          summary: 'Detalhe de um produto',
          description: 'Produto inativo só aparece para o próprio produtor (token opcional).',
          parameters: [idParam],
          responses: { ...ok('`{ product }`'), ...errors.notFound },
        }),
        patch: op({
          tag: 'Catálogo',
          summary: 'Edita um produto próprio',
          auth: true,
          parameters: [idParam],
          requestBody: jsonBody(updateProductSchema),
          responses: { ...ok('`{ product }`'), ...errors.validation, ...errors.role, ...errors.notFound },
        }),
        delete: op({
          tag: 'Catálogo',
          summary: 'Desativa um produto próprio',
          auth: true,
          parameters: [idParam],
          responses: { ...ok('`{ product }`'), ...errors.role, ...errors.notFound },
        }),
      },
      '/products/{id}/images': {
        post: op({
          tag: 'Catálogo',
          summary: 'Adiciona uma foto ao produto (até 5)',
          auth: true,
          parameters: [idParam],
          requestBody: imageBody,
          responses: { ...ok('`{ product }`', '201'), ...errors.validation, ...errors.role, ...errors.notFound },
        }),
      },
      '/products/{id}/images/{imageId}': {
        delete: op({
          tag: 'Catálogo',
          summary: 'Remove uma foto do produto',
          auth: true,
          parameters: [idParam, pathParam('imageId')],
          responses: { ...ok('`{ product }`'), ...errors.role, ...errors.notFound },
        }),
      },
      '/images/{id}': {
        get: op({ tag: 'Catálogo', summary: 'Arquivo de uma foto de produto (público)', parameters: [idParam], responses: { ...ok('A imagem.'), ...errors.notFound } }),
      },

      '/locations/states/{state}/cities': {
        get: op({
          tag: 'Localidades',
          summary: 'Cidades de uma UF',
          parameters: [{ name: 'state', in: 'path', required: true, description: 'UF, ex.: SP', schema: { type: 'string' } }],
          responses: { ...ok('`{ items }`'), ...errors.validation },
        }),
      },

      '/demands': {
        get: op({
          tag: 'Demandas',
          summary: 'Busca demandas abertas',
          auth: true,
          parameters: queryParams(demandSearchSchema),
          responses: { ...ok('Página de demandas.'), ...errors.validation },
        }),
        post: op({
          tag: 'Demandas',
          summary: 'Publica uma demanda (comprador)',
          auth: true,
          requestBody: jsonBody(createDemandSchema),
          responses: { ...ok('`{ demand }`', '201'), ...errors.validation, ...errors.role },
        }),
      },
      '/demands/mine': {
        get: op({
          tag: 'Demandas',
          summary: 'Demandas do comprador logado',
          auth: true,
          parameters: queryParams(paginationSchema),
          responses: { ...ok('Página de demandas.'), ...errors.role },
        }),
      },
      '/demands/{id}': {
        get: op({ tag: 'Demandas', summary: 'Detalhe de uma demanda', auth: true, parameters: [idParam], responses: { ...ok('Demanda e dados relacionados.'), ...errors.notFound } }),
        patch: op({
          tag: 'Demandas',
          summary: 'Edita uma demanda própria',
          auth: true,
          parameters: [idParam],
          requestBody: jsonBody(updateDemandSchema),
          responses: { ...ok('`{ demand }`'), ...errors.validation, ...errors.role, ...errors.notFound, ...errors.conflict },
        }),
        delete: op({
          tag: 'Demandas',
          summary: 'Cancela uma demanda própria',
          auth: true,
          parameters: [idParam],
          responses: { ...ok('`{ demand }`'), ...errors.role, ...errors.notFound, ...errors.conflict },
        }),
      },
      '/demands/{id}/interests': {
        get: op({
          tag: 'Ofertas',
          summary: 'Ofertas recebidas numa demanda própria (comprador)',
          auth: true,
          parameters: [idParam],
          responses: { ...ok('`{ items }`'), ...errors.role, ...errors.notFound },
        }),
        post: op({
          tag: 'Ofertas',
          summary: 'Envia uma oferta para a demanda (produtor)',
          auth: true,
          parameters: [idParam],
          requestBody: jsonBody(createInterestSchema),
          responses: { ...ok('`{ interest }`', '201'), ...errors.validation, ...errors.role, ...errors.notFound, ...errors.conflict },
        }),
      },
      '/interests/mine': {
        get: op({
          tag: 'Ofertas',
          summary: 'Ofertas enviadas pelo produtor logado',
          auth: true,
          parameters: queryParams(paginationSchema),
          responses: { ...ok('Página de ofertas.'), ...errors.role },
        }),
      },
      '/interests/{id}': {
        patch: op({
          tag: 'Ofertas',
          summary: 'Atualiza uma oferta',
          description: 'O produtor edita ou retira a própria oferta; o comprador dono da demanda aceita ou recusa.',
          auth: true,
          parameters: [idParam],
          requestBody: jsonBody(updateInterestSchema),
          responses: { ...ok('`{ interest }`'), ...errors.validation, ...errors.role, ...errors.notFound, ...errors.conflict },
        }),
      },

      '/orders': {
        get: op({
          tag: 'Pedidos',
          summary: 'Pedidos feitos (comprador) ou recebidos (produtor)',
          auth: true,
          parameters: queryParams(orderListSchema),
          responses: { ...ok('Página de pedidos.'), ...errors.validation },
        }),
        post: op({
          tag: 'Pedidos',
          summary: 'Cria um pedido (comprador)',
          description: 'Pelo catálogo (`productId` + `quantity`) ou a partir de uma oferta aceita (`interestId`). Preço e total são calculados pela API.',
          auth: true,
          requestBody: jsonBody(createOrderSchema),
          responses: { ...ok('`{ order }`', '201'), ...errors.validation, ...errors.role, ...errors.notFound, ...errors.conflict },
        }),
      },
      '/orders/unread': {
        get: op({ tag: 'Pedidos', summary: 'Total de mensagens não lidas nos pedidos', auth: true, responses: ok('`{ total }`') }),
      },
      '/orders/{id}': {
        get: op({ tag: 'Pedidos', summary: 'Detalhe de um pedido (só as partes)', auth: true, parameters: [idParam], responses: { ...ok('`{ order }`'), ...errors.notFound } }),
      },
      '/orders/{id}/not-received': {
        post: op({
          tag: 'Pedidos',
          summary: 'Comprador avisa que não recebeu o pedido pronto',
          description: 'O status não muda, mas o produtor deixa de poder concluir o pedido sozinho.',
          auth: true,
          parameters: [idParam],
          requestBody: jsonBody(notReceivedSchema),
          responses: { ...ok('`{ order }`'), ...errors.validation, ...errors.role, ...errors.notFound, ...errors.conflict },
        }),
      },
      '/orders/{id}/status': {
        patch: op({
          tag: 'Pedidos',
          summary: 'Avança o status do pedido',
          description: 'Quem pode cada transição é decidido pela máquina de estados do pedido. O produtor só conclui 7 dias depois de marcar como pronto, se o comprador não responder.',
          auth: true,
          parameters: [idParam],
          requestBody: jsonBody(updateOrderStatusSchema),
          responses: { ...ok('`{ order }`'), ...errors.validation, ...errors.role, ...errors.notFound, ...errors.conflict },
        }),
      },
      '/orders/{id}/messages': {
        get: op({
          tag: 'Pedidos',
          summary: 'Chat do pedido (marca as recebidas como lidas)',
          auth: true,
          parameters: [idParam],
          responses: { ...ok('Mensagens do pedido.'), ...errors.notFound },
        }),
        post: op({
          tag: 'Pedidos',
          summary: 'Envia mensagem no chat do pedido',
          auth: true,
          parameters: [idParam],
          requestBody: jsonBody(sendMessageSchema),
          responses: { ...ok('`{ message }`', '201'), ...errors.validation, ...errors.notFound, ...errors.rateLimit },
        }),
      },
      '/orders/{id}/messages/{messageId}': {
        patch: op({
          tag: 'Pedidos',
          summary: 'Edita a própria mensagem',
          description: 'A mensagem passa a trazer `editedAt`. Mensagem da outra parte ou já apagada responde 404.',
          auth: true,
          parameters: [idParam, pathParam('messageId')],
          requestBody: jsonBody(sendMessageSchema),
          responses: { ...ok('`{ message }`'), ...errors.validation, ...errors.notFound, ...errors.conflict, ...errors.rateLimit },
        }),
        delete: op({
          tag: 'Pedidos',
          summary: 'Apaga a própria mensagem para as duas partes',
          description: 'O texto é removido do banco; no lugar fica um aviso (`deleted: true`).',
          auth: true,
          parameters: [idParam, pathParam('messageId')],
          responses: { ...ok('`{ message }`'), ...errors.validation, ...errors.notFound, ...errors.conflict },
        }),
      },
      '/orders/{id}/reviews': {
        get: op({
          tag: 'Pedidos',
          summary: 'Avaliações do pedido (só as partes)',
          description: 'Devolve `{ reviews: { mine, theirs, canReview } }`.',
          auth: true,
          parameters: [idParam],
          responses: { ...ok('`{ reviews }`'), ...errors.notFound },
        }),
        post: op({
          tag: 'Pedidos',
          summary: 'Comprador avalia o produtor de um pedido concluído',
          description: 'Nota inteira de 1 a 5 e comentário opcional. Uma avaliação por pedido; o avaliado sai do pedido. O produtor do pedido recebe 403.',
          auth: true,
          parameters: [idParam],
          requestBody: jsonBody(reviewSchema),
          responses: { ...ok('`{ reviews }`', '201'), ...errors.validation, ...errors.role, ...errors.notFound, ...errors.conflict },
        }),
        put: op({
          tag: 'Pedidos',
          summary: 'Comprador edita a própria avaliação',
          description: 'Substitui a nota e o comentário; sem `comment`, o comentário é apagado.',
          auth: true,
          parameters: [idParam],
          requestBody: jsonBody(reviewSchema),
          responses: { ...ok('`{ reviews }`'), ...errors.validation, ...errors.role, ...errors.notFound },
        }),
        delete: op({
          tag: 'Pedidos',
          summary: 'Comprador exclui a própria avaliação',
          description: 'A nota sai da média do produtor. O pedido pode ser avaliado de novo.',
          auth: true,
          parameters: [idParam],
          responses: { ...ok('`{ reviews }`'), ...errors.role, ...errors.notFound },
        }),
      },

      '/producers/{id}': {
        get: op({
          tag: 'Produtores',
          summary: 'Perfil público do produtor',
          description: 'Dados públicos mínimos (sem e-mail nem telefone), nota média e, para comprador logado, se é favorito. Os produtos saem de `GET /products?producerId=`.',
          parameters: [idParam],
          responses: { ...ok('`{ producer }`'), ...errors.validation, ...errors.notFound },
        }),
      },
      '/producers/{id}/reviews': {
        get: op({
          tag: 'Produtores',
          summary: 'Avaliações recebidas pelo produtor (mais novas primeiro)',
          parameters: [idParam, ...queryParams(paginationSchema)],
          responses: { ...ok('Página de avaliações.'), ...errors.validation, ...errors.notFound },
        }),
      },

      '/favorites': {
        get: op({
          tag: 'Favoritos',
          summary: 'Produtores salvos (comprador)',
          auth: true,
          parameters: queryParams(paginationSchema),
          responses: { ...ok('Página de produtores.'), ...errors.role },
        }),
      },
      '/favorites/{producerId}': {
        post: op({
          tag: 'Favoritos',
          summary: 'Salva um produtor (idempotente)',
          auth: true,
          parameters: [pathParam('producerId', 'Produtor (UUID).')],
          responses: { ...ok('Salvo.', '204'), ...errors.role, ...errors.notFound },
        }),
        delete: op({
          tag: 'Favoritos',
          summary: 'Remove um produtor dos salvos (idempotente)',
          auth: true,
          parameters: [pathParam('producerId', 'Produtor (UUID).')],
          responses: { ...ok('Removido.', '204'), ...errors.role },
        }),
      },

      '/conversations': {
        get: op({ tag: 'Conversas', summary: 'Conversas da conta logada', auth: true, parameters: queryParams(paginationSchema), responses: ok('Página de conversas.') }),
        post: op({
          tag: 'Conversas',
          summary: 'Abre (ou retoma) a conversa sobre um produto (comprador)',
          auth: true,
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['productId'],
                  additionalProperties: false,
                  properties: { productId: { type: 'string', format: 'uuid' } },
                },
              },
            },
          },
          responses: { ...ok('`{ conversation }`', '201'), ...errors.validation, ...errors.role, ...errors.notFound },
        }),
      },
      '/conversations/unread': {
        get: op({ tag: 'Conversas', summary: 'Total de mensagens não lidas nas conversas', auth: true, responses: ok('`{ total }`') }),
      },
      '/conversations/{id}': {
        get: op({ tag: 'Conversas', summary: 'Detalhe de uma conversa (só as partes)', auth: true, parameters: [idParam], responses: { ...ok('`{ conversation }`'), ...errors.notFound } }),
      },
      '/conversations/{id}/messages': {
        get: op({ tag: 'Conversas', summary: 'Mensagens da conversa', auth: true, parameters: [idParam], responses: { ...ok('Mensagens da conversa.'), ...errors.notFound } }),
        post: op({
          tag: 'Conversas',
          summary: 'Envia mensagem na conversa',
          auth: true,
          parameters: [idParam],
          requestBody: jsonBody(sendMessageSchema),
          responses: { ...ok('`{ message }`', '201'), ...errors.validation, ...errors.notFound, ...errors.rateLimit },
        }),
      },
      '/conversations/{id}/messages/{messageId}': {
        patch: op({
          tag: 'Conversas',
          summary: 'Edita a própria mensagem',
          description: 'A mensagem passa a trazer `editedAt`. Mensagem da outra parte ou já apagada responde 404.',
          auth: true,
          parameters: [idParam, pathParam('messageId')],
          requestBody: jsonBody(sendMessageSchema),
          responses: { ...ok('`{ message }`'), ...errors.validation, ...errors.notFound, ...errors.rateLimit },
        }),
        delete: op({
          tag: 'Conversas',
          summary: 'Apaga a própria mensagem para as duas partes',
          description: 'O texto é removido do banco; no lugar fica um aviso (`deleted: true`).',
          auth: true,
          parameters: [idParam, pathParam('messageId')],
          responses: { ...ok('`{ message }`'), ...errors.validation, ...errors.notFound },
        }),
      },

      '/assistant/status': {
        get: op({ tag: 'Assistente', summary: 'Diz se o assistente está configurado', auth: true, responses: ok('`{ disponivel }`') }),
      },
      '/assistant': {
        post: op({
          tag: 'Assistente',
          summary: 'Faz uma pergunta ao assistente de IA',
          description: 'O assistente só consulta dados reais com ferramentas de leitura; nunca publica, oferta, aceita ou compra. Limite de 8 perguntas por minuto.',
          auth: true,
          requestBody: jsonBody(assistantRequestSchema),
          responses: { ...ok('Resposta do assistente.'), ...errors.validation, ...errors.rateLimit, '503': errorResponse('Assistente não configurado ou indisponível.') },
        }),
      },
    },
  }
}

import { Router } from 'express'
import swaggerUi from 'swagger-ui-express'

import { buildOpenApiSpec } from '../docs/openapi.js'

const REPO_URL = 'https://github.com/fabyolafc/RocaDireta'

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

/** Página de apresentação servida na raiz da API, com o link do Swagger. */
export function renderHomePage(webOrigin: string): string {
  const site = escapeHtml(webOrigin)
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>RoçaDireta API</title>
<style>
  :root { color-scheme: light; --verde: #2f6b2f; --verde-claro: #e8f2e4; --texto: #1f2a1f; --suave: #5b6b5b; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color: var(--texto); background: #fbfaf5; line-height: 1.55; }
  main { max-width: 760px; margin: 0 auto; padding: 48px 20px 64px; }
  h1 { font-size: 2rem; margin: 0 0 4px; }
  h2 { font-size: 1.15rem; margin: 36px 0 10px; }
  .slogan { margin: 0 0 20px; color: var(--verde); font-weight: 600; }
  p { margin: 0 0 12px; }
  .acoes { display: flex; flex-wrap: wrap; gap: 12px; margin: 24px 0 8px; }
  .botao { display: inline-block; padding: 12px 20px; border-radius: 10px; font-weight: 600; text-decoration: none; border: 2px solid var(--verde); }
  .principal { background: var(--verde); color: #fff; }
  .secundario { background: #fff; color: var(--verde); }
  .botao:focus-visible, a:focus-visible { outline: 3px solid #e0a526; outline-offset: 2px; }
  ul { padding-left: 20px; margin: 0; }
  li { margin-bottom: 6px; }
  code { background: var(--verde-claro); padding: 1px 6px; border-radius: 6px; font-size: .92em; }
  .status { display: inline-block; margin-bottom: 16px; padding: 4px 10px; border-radius: 999px; background: var(--verde-claro); color: var(--verde); font-size: .9rem; font-weight: 600; }
  footer { margin-top: 40px; color: var(--suave); font-size: .9rem; }
  a { color: var(--verde); }
</style>
</head>
<body>
<main>
  <span class="status">API no ar</span>
  <h1>🌱 RoçaDireta API</h1>
  <p class="slogan">Do produtor para quem compra.</p>
  <p>Back-end do RoçaDireta, um marketplace rural que liga quem planta a quem compra, sem intermediário.
  Produtores publicam o que colheram, compradores publicam o que precisam, e os dois fecham negócio por pedidos e chat,
  com um assistente de IA que ajuda a encontrar oportunidades.</p>

  <div class="acoes">
    <a class="botao principal" href="/docs">Abrir a documentação (Swagger)</a>
    <a class="botao secundario" href="${site}">Acessar o site</a>
  </div>

  <h2>O que a API oferece</h2>
  <ul>
    <li><strong>Contas:</strong> cadastro de comprador ou produtor, login com JWT e redefinição de senha por e-mail.</li>
    <li><strong>Catálogo:</strong> produtos com fotos, busca, filtros por categoria, UF e cidade, e ordenação.</li>
    <li><strong>Demandas e ofertas:</strong> o comprador diz o que precisa e os produtores respondem com ofertas.</li>
    <li><strong>Pedidos e chat:</strong> preço e total calculados no servidor, status por máquina de estados e conversa entre as partes.</li>
    <li><strong>Assistente de IA:</strong> consulta os dados reais com ferramentas só de leitura; nunca publica, oferta ou compra.</li>
  </ul>

  <h2>Como usar</h2>
  <ul>
    <li>Explore e teste as rotas no <a href="/docs">Swagger</a>; a especificação OpenAPI está em <a href="/openapi.json"><code>/openapi.json</code></a>.</li>
    <li>Para rotas protegidas, entre por <code>POST /auth/login</code> e envie <code>Authorization: Bearer &lt;token&gt;</code>.</li>
    <li>Dinheiro e quantidade trafegam como texto decimal (<code>"12.50"</code>); erros vêm em <code>{ error: { code, message } }</code>.</li>
    <li>Saúde do servidor: <a href="/health"><code>/health</code></a>.</li>
  </ul>

  <h2>Tecnologias</h2>
  <p>Node.js 22, Express 5, TypeScript, Zod, Prisma e PostgreSQL. IA com Google Gemini ou Anthropic Claude.</p>

  <footer>
    <a href="${REPO_URL}">Código no GitHub</a> ·
    <a href="${REPO_URL}/blob/main/docs/documentacao-tecnica.md">Documentação técnica</a><br>
    Desenvolvido por Fabyola Campos.
  </footer>
</main>
</body>
</html>`
}

/** Raiz com a apresentação do projeto, especificação OpenAPI e Swagger UI. */
export function createDocsRouter(webOrigin: string): Router {
  const router = Router()
  const spec = buildOpenApiSpec()
  const homePage = renderHomePage(webOrigin)

  router.get('/', (_req, res) => {
    res.type('html').send(homePage)
  })
  router.get('/openapi.json', (_req, res) => {
    res.json(spec)
  })
  router.use(
    '/docs',
    swaggerUi.serve,
    swaggerUi.setup(spec, {
      customSiteTitle: 'RoçaDireta API — Swagger',
      swaggerOptions: { persistAuthorization: true, docExpansion: 'none' },
    }),
  )
  return router
}

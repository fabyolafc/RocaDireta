# AGENTS.md — RoçaDireta

Instruções para qualquer agente de código (Claude Code, Codex, Cursor etc.)
que trabalhe neste repositório. A especificação completa do produto, o modelo
de dados e o roadmap estão no `CLAUDE.md`; decisões de arquitetura ficam em
`docs/adr/`.

## O projeto

Marketplace rural mobile-first: produtores publicam produtos, compradores
publicam demandas, produtores fazem ofertas e o comprador aceita uma. Um
assistente de IA consulta e sugere, mas nunca executa ações comerciais.
Entrega e Demo Day: **17/12/2026**, com escopo de MVP enxuto.

## Estrutura

| Caminho | O que é |
|---|---|
| `apps/api` | Express 5 + TypeScript strict + Zod 4 + Prisma 7 (Postgres/Neon) |
| `apps/api/src/{routes,services,repositories,schemas,domain}` | HTTP → regras de negócio → persistência; `domain/` tem funções puras |
| `apps/api/src/ai` | agente: loop, ferramentas, porta do LLM, schemas da resposta |
| `apps/api/prompts` | prompts versionados (`assistente.v2.md` em uso) |
| `apps/api/test`, `apps/api/evals` | testes (vitest, sem banco) e evals com o modelo real |
| `apps/web` | React 19 + Vite + Tailwind v4 + react-router |
| `prisma/` | schema e migrations versionadas |
| `meu-mcp-server/` | servidor MCP independente (pacote próprio) |
| `.agents/` | fonte de verdade de skills e subagentes (copiados para `.claude/` por `npm run agents:sync`) |

## Comandos (na raiz)

```bash
npm run dev:api / npm run dev:web
npm run verify          # lint + typecheck de API e web (o mesmo do pre-commit)
npm run test:api        # testes da API, sem banco e sem rede
npm run test:db         # pedidos e demandas num PostgreSQL local (TEST_DATABASE_URL; ver docs)
npm run evals:api       # evals do assistente com o modelo real (custa tokens; precisa de AI_* no .env)
npm run build:api && npm run build:web
npm run db:validate / npm run db:generate
```

## Convenções de código

- TypeScript strict. Sem `any`, `@ts-ignore`, casts para calar o compilador ou
  regras de lint desligadas: corrija a causa.
- Toda entrada é validada com Zod no backend (corpo, query e parâmetros), mesmo
  que o frontend já valide.
- Dinheiro e quantidade trafegam como **string decimal** (`"12.50"`) e são
  `Decimal` no banco; nunca use `number` como fonte de verdade financeira.
- Datas de negócio em `AAAA-MM-DD` no fuso de Brasília (`utils/date.ts`); o
  relógio é injetável nos testes.
- Recurso alheio responde **404, não 403**, para não confirmar que o ID existe.
  O usuário vem sempre do token, nunca do corpo da requisição.
- Mudança de status passa por máquina de estados em `domain/` e por update
  condicional no repositório, para evitar corrida.
- Erros no formato `{ error: { code, message, details? } }`, sem detalhes internos.
- Dependências entram por `createApp(deps)`: testes usam repositórios em
  memória e um LLM roteirizado. Teste novo de regra crítica precisa conferir o
  cenário negativo.
- Interface e mensagens em português do Brasil; identificadores de código em inglês.

## Regras que não podem ser quebradas

- Nunca versione nem imprima segredos (`.env`, chaves, `DATABASE_URL`). Nunca use
  prefixo `VITE_` para segredo.
- Não rode `prisma migrate reset`, não apague dados, não faça deploy e não
  publique nada sem autorização explícita. Migration aplicada não se edita:
  crie uma corretiva.
- A IA só sugere. Nenhuma ferramenta do agente pode publicar, ofertar, aceitar,
  alterar preço ou fechar compra. Saída do modelo é entrada não confiável:
  valide com schema antes de usar.
- Não invente coordenadas, distâncias, preços ou disponibilidade.
- Não afirme que testes, build ou evals passaram sem ter rodado.

## Fluxo de trabalho

- Uma branch por etapa (`feat/...`, `fix/...`, `chore/...`); a `main` é
  protegida e só recebe PR com CI verde.
- Commits em **Conventional Commits** (`feat(ai): ...`, `fix(demands): ...`).
  O hook `commit-msg` rejeita mensagens fora do padrão.
- O hook `pre-commit` (Husky) roda `npm run verify`. O CI roda lint, tipos,
  testes, build e os evals do assistente.
- Em cada PR, o workflow **Revisão** (`.github/workflows/review.yml`) roda o
  subagente `revisor` com a skill `revisao-regras-negocio` (ambos em `.agents/`)
  e comenta os achados na PR. Responda pelo número do achado; ao corrigir, cite
  `(review #N)` no commit, com N = número da PR. Localmente, o mesmo revisor roda
  no Claude Code.
- O CI também roda o **gitleaks** em todo PR e push na `main`.
- Mudou prompt, ferramenta ou modelo do assistente? Rode `npm run evals:api`.

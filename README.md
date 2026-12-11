# RoçaDireta

> Do produtor para quem compra.

Marketplace rural que conecta produtores a consumidores, restaurantes, mercados e
pequenos comércios, combinando oferta publicada pelo produtor e demanda publicada
pelo comprador, com negociação, pedidos, chat e assistência por IA.

Etapas concluídas: **1 — Fundação**, **2 — Banco de dados** e **3 — Autenticação**
(cadastro, login, JWT, controle por papel e telas de conta). Catálogo, demandas, ofertas e o agente de IA são as próximas etapas — veja `CLAUDE.md`.

## Stack

- **Frontend:** React, TypeScript (modo estrito), Vite, Tailwind CSS v4.
- **Backend:** Node.js, Express, TypeScript (modo estrito), Zod.
- **Banco de dados:** PostgreSQL (Neon) com Prisma ORM 7 e migrations versionadas.

## Estrutura do repositório

```text
rocaDireta/
├── apps/
│   ├── web/   → Frontend (React + Vite + Tailwind)
│   └── api/   → Backend (Express + TypeScript)
├── prisma/
│   ├── schema.prisma   → models, enums, relações e índices
│   └── migrations/     → migrations SQL versionadas
├── .env.example
├── .gitignore
├── package.json       → raiz do monorepo (npm workspaces)
└── README.md
```

## Pré-requisitos

- Node.js 20 LTS ou superior (testado com v22).
- npm 10 ou superior (vem com o Node).
- PostgreSQL 14+ (usamos o Neon hospedado; não é preciso instalar localmente).

## Configuração do ambiente

1. Copie o arquivo de variáveis de ambiente na raiz do projeto:

   ```bash
   cp .env.example .env
   ```

2. Preencha no `.env`:
   - `DATABASE_URL`: connection string do seu PostgreSQL (ex.: Neon).
   - `JWT_SECRET`: segredo aleatório com 32+ caracteres (comando no `.env.example`).
   - `JWT_EXPIRES_IN`: validade do login (padrão `8h`).

   A API recusa iniciar se alguma variável obrigatória faltar, mostrando só o
   nome da variável (nunca o valor).

3. Se for usar o app web separadamente, copie também `apps/web/.env.example`
   para `apps/web/.env` e ajuste `VITE_API_URL` se necessário.

## Instalação

Na raiz do projeto (instala as dependências de `apps/web` e `apps/api` via
npm workspaces):

```bash
npm install
```

## Executando em desenvolvimento

Em dois terminais separados, a partir da raiz do projeto:

```bash
npm run dev:api   # inicia a API em http://localhost:3333
npm run dev:web   # inicia o frontend em http://localhost:5173
```

Health check da API: `GET http://localhost:3333/health`.

## Build

```bash
npm run build:api
npm run build:web
```

## Banco de dados (Prisma + PostgreSQL)

O banco de desenvolvimento é um **PostgreSQL hospedado no Neon** (plano gratuito).
Coloque a connection string em `DATABASE_URL` no `.env` da raiz — nunca no
`.env.example`, no código ou em commits.

### Modelos (Etapa 2 — recorte do MVP)

| Model | Função |
|---|---|
| `User` | Conta com papel `PRODUCER`, `BUYER` ou `ADMIN`; e-mail único e normalizado. |
| `ProducerProfile` | Dados da propriedade (1:1 com o usuário produtor). |
| `Category` | Categorias de produtos (9 iniciais, inseridas pela migration). |
| `Product` / `ProductImage` | Oferta publicada pelo produtor. |
| `Demand` | Necessidade publicada pelo comprador. |
| `DemandInterest` | Oferta de um produtor para uma demanda (máx. 1 por produtor/demanda). |

Pedidos, chat, avaliações e favoritos entram em migrations futuras.

### Decisões de modelagem

- **Dinheiro** em `Decimal(12,2)` e **quantidades** em `Decimal(12,3)`; nunca `Float`.
- `Product.quantity` é o **estoque atual** disponível, não a quantidade inicial.
- Preços são **por unidade** (`unit`), em BRL. A oferta (`DemandInterest`) usa a
  mesma unidade da demanda.
- `Demand.maxPrice` ausente significa "sem teto informado" — o matching **não**
  presume que o preço está dentro do limite.
- Coordenadas do usuário são opcionais e só existem em par (lat + long). Sem elas,
  o matching não pontua proximidade.
- Exclusão: `Restrict` por padrão; `Cascade` só em `ProducerProfile` e
  `ProductImage`; `SetNull` em referências opcionais (categoria da demanda,
  produto da oferta). Produtos e demandas devem ser **desativados/cancelados**, não
  apagados.
- **CHECK constraints** (adicionadas manualmente ao SQL da migration inicial):
  e-mail em minúsculas e sem espaços, UF com 2 letras maiúsculas, quantidades e
  preços positivos, produto com ao menos uma forma de entrega/retirada.
- Status com enums explícitos: `ProductStatus` (ACTIVE/INACTIVE),
  `DemandStatus` (OPEN/CLOSED/CANCELLED), `InterestStatus`
  (PENDING/ACCEPTED/REJECTED/WITHDRAWN). As transições serão validadas na API.

### Comandos (na raiz do projeto)

```bash
npm run db:validate   # valida o schema.prisma
npm run db:generate   # gera o Prisma Client
npm run db:migrate    # prisma migrate dev: cria/aplica migrations no banco do .env
npm run db:studio     # abre o Prisma Studio
```

Para aplicar as migrations existentes em outro banco (ex.: produção), use
`npx prisma migrate deploy`. Nunca rode `prisma migrate reset` em um banco com
dados reais.

Ao criar uma migration que precise de SQL manual (CHECK, dados de referência),
gere-a com `npx prisma migrate dev --create-only --name <nome>`, edite o SQL e
depois rode `npm run db:migrate`. Não edite migrations já aplicadas: crie uma
migration corretiva.

## Autenticação (Etapa 3)

| Método | Rota | Acesso | Descrição |
|---|---|---|---|
| POST | `/auth/register` | público | Cria conta `PRODUCER` ou `BUYER` (produtor envia `producerProfile.farmName`). Devolve `{ token, user }`. |
| POST | `/auth/login` | público | Devolve `{ token, user }`. |
| GET | `/users/me` | autenticado | Dados do próprio usuário. |

- **Senha:** hash com `scrypt` (`node:crypto`), salt aleatório por usuário; o hash
  nunca sai da API. Mínimo de 8 caracteres.
- **Token:** JWT HS256 (`jose`) com `sub`, `role`, emissor e audiência fixos,
  enviado em `Authorization: Bearer <token>`. Validade por `JWT_EXPIRES_IN`.
  **Não há refresh token no MVP:** quando expira, a API responde 401 e o
  frontend volta para a tela de login avisando que a sessão expirou.
- **Papéis:** `ADMIN` não pode ser auto-cadastrado. `requireRole(...)` protege as
  rotas por papel (usado a partir da Etapa 5). O papel vem do token; se um papel
  for alterado, vale a partir do próximo login.
- **Login:** mesma mensagem e tempo de resposta para e-mail inexistente e senha
  errada, para não revelar quem tem conta.
- **Rate limit:** 20 requisições a `/auth/*` por IP a cada 15 minutos (429 depois).
- **Erros:** formato único `{ error: { code, message, details? } }` com códigos
  `VALIDATION_ERROR` (400), `UNAUTHENTICATED` (401), `FORBIDDEN` (403),
  `NOT_FOUND` (404), `CONFLICT` (409), `RATE_LIMITED` (429), `INTERNAL_ERROR` (500).
- **Frontend:** telas `/cadastro`, `/entrar` e `/minha-conta` (protegida). O token
  fica no `localStorage`; esconder rotas no front é só conveniência — a
  autorização real é feita pela API.
- **Ainda não implementado:** recuperação de senha (exige envio de e-mail, sem
  SMTP configurado) e edição de perfil (Etapa 4).

## Testes e CI

```bash
npm run test:api        # vitest + supertest (não acessa o banco: repositórios em memória)
npm run typecheck:api
npm run lint:web
npm run build:api && npm run build:web
```

O workflow `.github/workflows/ci.yml` roda em todo pull request e em push na
`main`: valida o schema Prisma, typecheck, testes e build da API, lint e build do
frontend, e os testes do servidor MCP.

## Lint e verificação de tipos

```bash
npm run lint:web        # oxlint no frontend
npm run typecheck:api   # tsc --noEmit no backend
```

## Limitações conhecidas desta etapa

- Ainda não há catálogo de produtos, demandas, ofertas ou IA (próximas etapas do
  MVP). Pedidos, chat, avaliações e administração ficam para depois do Demo Day.
- `npm audit` aponta vulnerabilidades em ferramentas de desenvolvimento já
  existentes (CLI do Prisma e `cross-spawn`); avaliar atualização antes do deploy.
- O endpoint `/health` é uma verificação simples de disponibilidade do
  processo (ainda não verifica a conexão com o banco).

## Roadmap

Consulte `CLAUDE.md` para o roteiro completo de etapas (autenticação, perfis,
catálogo, demandas e ofertas, pedidos, chat, avaliações, administração, IA e
matching).

# RoçaDireta

> Do produtor para quem compra.

Marketplace rural que conecta produtores a consumidores, restaurantes, mercados e
pequenos comércios, combinando oferta publicada pelo produtor e demanda publicada
pelo comprador, com negociação, pedidos, chat e assistência por IA.

Este repositório concluiu a **Etapa 1 — Fundação** e a **Etapa 2 — Banco de dados**
(schema Prisma e migration inicial). Não há autenticação, catálogo, demandas, pedidos,
chat ou IA implementados ainda — veja `CLAUDE.md` para o roteiro completo.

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

2. Ajuste os valores conforme o seu ambiente. Nesta etapa, apenas `NODE_ENV`,
   `PORT` e `WEB_ORIGIN` são utilizados pela API. As demais variáveis
   (`DATABASE_URL`, `JWT_SECRET`, IA, armazenamento, e-mail) serão exigidas em
   etapas futuras, conforme os recursos forem implementados.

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

## Lint e verificação de tipos

```bash
npm run lint:web        # oxlint no frontend
npm run typecheck:api   # tsc --noEmit no backend
```

## Limitações conhecidas desta etapa

- Não há autenticação, CRUD de produtos, demandas, pedidos, chat, avaliações,
  administração ou IA — escopo das próximas etapas.
- O endpoint `/health` é uma verificação simples de disponibilidade do
  processo (ainda não verifica a conexão com o banco).

## Roadmap

Consulte `CLAUDE.md` para o roteiro completo de etapas (autenticação, perfis,
catálogo, demandas e ofertas, pedidos, chat, avaliações, administração, IA e
matching).

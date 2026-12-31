# RoçaDireta — documentação técnica

> Referência para quem desenvolve: rotas da API, regras de negócio, banco,
> assistente de IA, testes e processo. A apresentação do projeto está no
> [README](../README.md).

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

Health check da API: `GET http://localhost:3333/health` (só o processo) e
`GET http://localhost:3333/health/db` (consulta o banco; 503 se ele não responder).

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
| `Category` | Categorias de produtos (9 iniciais + "Outros", inseridas por migrations). |
| `Product` / `ProductImage` | Oferta publicada pelo produtor. |
| `Demand` | Necessidade publicada pelo comprador. |
| `DemandInterest` | Oferta de um produtor para uma demanda (máx. 1 por produtor/demanda). |

Pedidos, chat, avaliações (`Review`) e favoritos (`Favorite`) vieram em
migrations seguintes.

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
| PATCH | `/users/me` | autenticado | Edita nome, telefone (vazio apaga), cidade/UF e, para produtor, `producerProfile` (propriedade, tipo de produção, apresentação, slogan de até 80 caracteres). E-mail, senha e papel não mudam aqui (400). |
| POST | `/auth/forgot-password` | público | `{ email }`. Sempre 202 com a mesma mensagem; se a conta existir, envia o link por e-mail. 503 `MAIL_NOT_CONFIGURED` sem envio configurado. |
| POST | `/auth/reset-password` | público | `{ token, password }`. Troca a senha; 400 `INVALID_RESET_TOKEN` se o link for inválido, usado ou vencido. |
| PATCH | `/users/me/password` | autenticado | `{ currentPassword, newPassword }`. 204; senha atual errada → 400 no campo `currentPassword`. 10 tentativas por usuário a cada 15 min. |
| PUT | `/users/me/avatar` | autenticado | Foto de perfil: o corpo é o arquivo (`image/*`, até 2 MB). Tipo conferido pelo conteúdo, metadados (GPS) removidos; cada envio gera um id novo. Devolve `{ user }` com `avatarId`. |
| DELETE | `/users/me/avatar` | autenticado | Remove a foto de perfil. |
| GET | `/avatars/:id` | público | Arquivo da foto de perfil, com cache imutável. |
| GET | `/locations/states/:uf/cities` | público | Cidades da UF (lista do IBGE guardada em `apps/api/src/data/brazilianCities.ts`), com cache de 1 dia. |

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
- **Rate limit** por IP a cada 15 minutos (429 depois), contado separadamente:
  50 cadastros, 20 logins **que falham** e 20 pedidos de recuperação de senha.
  Assim várias pessoas no mesmo Wi-Fi não travam umas às outras.
- **Erros:** formato único `{ error: { code, message, details? } }` com códigos
  `VALIDATION_ERROR` (400), `UNAUTHENTICATED` (401), `FORBIDDEN` (403),
  `NOT_FOUND` (404), `CONFLICT` (409), `RATE_LIMITED` (429), `INTERNAL_ERROR` (500);
  na recuperação de senha, `INVALID_RESET_TOKEN` (400) e `MAIL_NOT_CONFIGURED` (503).
- **Cidade:** cadastro e edição só aceitam uma cidade da UF escolhida; a API
  grava o nome oficial (`sao paulo` → `São Paulo`). A interface mostra um select
  de cidades que depende da UF.
- **Fluxo:** o cadastro cria a conta sem entrar e leva para `/entrar` com o
  e-mail preenchido; depois do login a pessoa vai para a página inicial, ou volta
  para a página protegida que tentou abrir.
- **Frontend:** telas `/cadastro`, `/entrar` e `/minha-conta` (protegida, com
  "Editar dados"). O token fica no `localStorage`; esconder rotas no front é só
  conveniência — a autorização real é feita pela API.
- **Recuperação de senha** (`services/passwordService.ts`, critérios em
  `specs/senha.md`):
  - o link (`/redefinir-senha#token=...`) vale **30 minutos**, é de **uso único**
    e pedir outro invalida o anterior; no máximo **1 e-mail por minuto** por conta;
  - o banco guarda só o **SHA-256** do token (tabela `PasswordResetToken`);
  - o token vai no **fragmento** (`#`), que não chega a servidores nem vai no
    Referer, e a página o tira da barra de endereço ao abrir;
  - a resposta é a mesma exista ou não a conta, e o envio acontece em segundo
    plano, para o tempo de resposta também não revelar;
  - a troca usa um update condicional numa transação: dois envios do mesmo link
    não trocam a senha duas vezes.
- **E-mail:** API HTTP do Brevo (`BREVO_API_KEY` + `MAIL_FROM`, `fetch` nativo,
  porta 443) tem prioridade; senão, SMTP via `nodemailer` (Gmail com senha de
  app funciona localmente). A Render gratuita bloqueia as portas SMTP (25, 465
  e 587), por isso em produção usa-se o Brevo. Sem nenhum dos dois, em
  desenvolvimento o e-mail é impresso no terminal da API. Falhas de envio vão
  para o log como `password_reset.send_failed` com o nome do erro e o status
  HTTP, sem e-mail, token ou chave.
- **Troca de senha logado:** em "Minha conta", com a senha atual; invalida
  links de redefinição pendentes.
- **Limitação:** sessões (JWT) já abertas continuam válidas até expirar depois
  de uma troca de senha, porque a API não guarda sessões.
- **Ainda não implementado:** troca de e-mail.

## Termos de uso e política de privacidade

- Páginas públicas `/termos` e `/privacidade` no site, com links no rodapé e no
  cadastro. Responsável, e-mail de contato e versão ficam em
  `apps/web/src/legal/legalInfo.ts`.
- O cadastro exige `acceptTerms: true` (400 sem ele, também no servidor) e grava
  `User.termsVersion` (versão vigente, `CURRENT_TERMS_VERSION` em
  `apps/api/src/domain/legal.ts`) e `User.termsAcceptedAt`, definidos pela API.
  Migration `20261223160000_terms_acceptance` (só adiciona colunas).
- Ao mudar o texto, atualize a versão **nos dois arquivos** (web e API).
- Os textos são uma **versão preliminar, sem revisão jurídica**, e dizem isso no
  topo. Descrevem o que o sistema faz hoje (dados coletados, o que é público,
  quando o contato é liberado, operadores como Render, Vercel, Neon, Brevo e o
  Google Gemini, provedor de IA em produção). Se o sistema mudar nesses pontos
  (por exemplo, trocar `AI_PROVIDER` na Render para `anthropic`), revise os textos.
- Pendente: pedir novo aceite a contas antigas (sem `termsVersion`) ou quando a
  versão mudar.

## Exportar e excluir a própria conta (LGPD)

- `GET /users/me/export`: os dados em JSON (conta, perfil, anúncios, demandas,
  ofertas, pedidos, mensagens enviadas, avaliações e favoritos). Sem hash de
  senha; da outra parte de um pedido vai só o primeiro nome.
- Em "Minha conta", o botão principal gera um **PDF no navegador**
  (`apps/web/src/utils/accountPdf.ts`, com jsPDF carregado só ao clicar), com
  logo, cores do site, foto de perfil e rótulos em português, para quem não lê
  JSON. O site oferece só o PDF; o JSON da rota pode ser enviado por e-mail a
  quem pedir portabilidade. Letra Helvetica (padrão do PDF), não a do site.
- `DELETE /users/me` com `{ password }`: confere a senha (400 no campo se
  errada), recusa com pedido `PENDING`, `ACCEPTED` ou `READY` (409) e, numa
  transação (`accountRepository.anonymize`):
  - apaga foto de perfil, perfil de produtor, fotos dos anúncios, tokens de
    redefinição e favoritos (dados e por ela);
  - desativa os anúncios (limpa descrição e registro de inspeção), cancela
    demandas abertas e retira ofertas pendentes;
  - troca o texto das mensagens das conversas sobre produto por
    "[mensagem removida]" e apaga comentários das avaliações que fez;
  - troca nome por "Conta excluída", e-mail por um marcador `.invalid` (o
    e-mail real fica livre), apaga telefone e coordenadas, põe um hash de senha
    inutilizável e marca `User.deletedAt`.
- O registro do usuário fica para manter os pedidos (com mensagens e notas das
  avaliações) da outra parte, sem dados pessoais e sem contato.
- Sessão: o JWT é conferido a cada requisição contra a conta
  (`utils/activeSessions.ts`, uma consulta pela chave primária); conta excluída
  ou inexistente vale como token inválido (401), não só quando o token expira.
- Migration `20261223180000_account_deletion` (só adiciona `deletedAt`).
- Mesmo limite da troca de senha (10 tentativas por usuário a cada 15 min).

## Deploy

- **API:** Render (Web Service, Node 22), Root Directory vazio (monorepo).
  Build: `npm ci --include=dev && npx prisma generate && npx prisma migrate deploy && npm run build:api`;
  start: `npm run start -w api`; health check em `/health` (não use `/health/db`:
  ele acordaria o banco o tempo todo). Em produção use
  `TRUST_PROXY=1` e `WEB_ORIGIN` com a URL exata do site. Para a recuperação
  de senha, defina `BREVO_API_KEY` e `MAIL_FROM` (remetente verificado no
  Brevo) e deixe `SMTP_HOST` vazio.
- **Site:** Vercel, Root Directory `apps/web`, install
  `npm install --prefix ../.. --include=dev`, variável `VITE_API_URL` com a URL
  da API. `apps/web/vercel.json` reescreve todas as rotas para `index.html`
  e define os cabeçalhos de segurança (CSP, `X-Frame-Options`,
  `X-Content-Type-Options`, `Referrer-Policy`). A CSP libera só a API de
  produção: se a URL da API mudar, atualize-a também ali e em `vite.config.ts`.
  O `vite preview` usa os mesmos cabeçalhos, então os e2e acusam bloqueios.

## Produtos e categorias (Etapas 5 e 6)

| Método | Rota | Acesso | Descrição |
|---|---|---|---|
| GET | `/categories` | público | Categorias ativas. |
| GET | `/products` | público | Catálogo paginado com filtros. |
| GET | `/products/:id` | público* | Detalhe. *Produto inativo: só o dono vê. |
| GET | `/products/mine` | produtor | Produtos do próprio produtor, inclusive inativos. |
| POST | `/products` | produtor | Publica produto (o dono vem do token). |
| PATCH | `/products/:id` | dono | Edita campos, inclusive `status` (ACTIVE/INACTIVE). |
| DELETE | `/products/:id` | dono | **Desativa** (não apaga) para preservar o histórico. |

**Categorias são fixas e curadas pela plataforma**: o produtor escolhe uma da
lista, não cria novas. Isso evita duplicatas ("Hortaliças", "Verduras",
"hortaliça") que quebrariam filtros e matching, e dispensa moderação de nomes.
O que não se encaixa vai para **"Outros"** (migration `20261211210000_category_outros`),
que aparece sempre por último na lista e **não conta como "mesma categoria" no
matching** (`domain/categories.ts`). Nova categoria entra por migration nova.

**Unidade "penca"** (`HAND`, migration `20261230120000_unit_penca`, só adiciona o
valor ao enum): para banana. Não há conversão entre unidades; como o tamanho da
penca varia, o formulário pede o peso ou o número de bananas na descrição.

**Origem animal e inspeção sanitária** (migration
`20261223140000_meat_category_inspection`, que também cria **"Carnes e aves"** e
**"Peixes"**): no Brasil, carnes, pescados, laticínios, ovos e mel só podem ser vendidos com registro em
serviço de inspeção (SIM municipal, SIE estadual ou SIF federal). Nessas
categorias (`INSPECTION_CATEGORY_SLUGS` em `domain/categories.ts`):

- `GET /categories` traz `requiresInspection: true`, e o formulário mostra a
  declaração obrigatória e o número do registro (opcional, até 40 caracteres:
  letras, números, espaço, `.`, `/`, `-`).
- A API recusa com 400 (campo `inspectionDeclared`) criar, editar ou reativar
  um produto **ativo** sem `inspectionDeclared: true`. Pausar (`INACTIVE`)
  continua possível; anúncios antigos sem a declaração só voltam ao catálogo
  com ela. A regra vale para o resultado final da edição (categoria e status).
- Fora dessas categorias os dois campos são zerados. O banco garante que não
  há número de registro sem a declaração (`CHECK`).
- A página do produto mostra o registro **como informado pelo produtor** e diz
  que a plataforma não o verifica. Isso não é verificação nem orientação
  jurídica; antes de abrir ao público, confirme as exigências com especialista.

**Filtros de `GET /products`** (lista fechada; qualquer outro valor → 400):
`q` (nome ou descrição), `categoryId`, `state` e `city` (do produtor),
`delivery=true`, `pickup=true`, `maxPrice`, `sort` (`recent` | `price_asc` |
`price_desc`), `page` e `pageSize` (máx. 50). Resposta:
`{ items, page, pageSize, total, totalPages }`.

Regras:
- O catálogo público mostra **só** produtos `ACTIVE`, com estoque maior que zero e
  de categoria ativa. Essas condições ficam fixas na query
  (`buildPublicSearchWhere`) e não podem ser removidas por filtro.
- Para quem não é dono, editar ou desativar um produto responde **404** (e não 403),
  para não confirmar que o ID existe. IDs que não são UUID respondem 400.
- O produtor exposto no produto tem só `id`, nome da propriedade, cidade e UF —
  nunca e-mail ou telefone.
- Preço e quantidade trafegam como **string decimal** (`"3.50"`, `"12.5"`); a API
  aceita vírgula na entrada. Preço com até 2 casas, quantidade com até 3.
- Estoque zero na edição é permitido: o produto continua ativo, mas some do
  catálogo até ser reabastecido.
- A data de disponibilidade padrão é "hoje" no fuso de Brasília.
- **Imagens ainda não são suportadas:** não há serviço de armazenamento
  configurado. O model `ProductImage` já existe para quando houver.

**Frontend:** `/produtos` (catálogo com busca, filtros na URL e paginação),
`/produtos/:id`, `/meus-produtos` (ativar/desativar), `/meus-produtos/novo` e
`/meus-produtos/:id/editar`.

## Demandas e ofertas (Etapas 7 e 8)

Todas as rotas exigem login.

| Método | Rota | Acesso | Descrição |
|---|---|---|---|
| GET | `/demands` | logado | Demandas **abertas e no prazo** (filtros: `q`, `categoryId`, `state`, `city`, paginação). Mais urgentes primeiro. |
| GET | `/demands/mine` | comprador | Demandas do próprio comprador, em qualquer status. |
| POST | `/demands` | comprador | Publica demanda. |
| GET | `/demands/:id` | logado* | Detalhe + `isOwner`, `myInterest` e, só para o dono, `interests`. *Encerrada/vencida: só dono e quem ofertou. |
| PATCH | `/demands/:id` | dono | Edita campos (só se `OPEN`) **ou** encerra com `{ "status": "CLOSED" }`. |
| DELETE | `/demands/:id` | dono | Cancela (não apaga). |
| POST | `/demands/:id/interests` | produtor | Envia oferta. |
| GET | `/demands/:id/interests` | dono | Compara ofertas (mais baratas primeiro). |
| GET | `/interests/mine` | produtor | Ofertas do produtor, com a demanda. |
| PATCH | `/interests/:id` | partes | Produtor: edita valores ou `WITHDRAWN`. Comprador: `ACCEPTED`/`REJECTED`. |

**Máquinas de estado** (`apps/api/src/domain/demandRules.ts`, testadas isoladamente):

| Objeto | Transição | Quem |
|---|---|---|
| Demanda | `OPEN → CLOSED` | comprador (encerrar) ou automático ao aceitar oferta |
| Demanda | `OPEN → CANCELLED` | comprador |
| Oferta | `PENDING → ACCEPTED` / `REJECTED` | comprador dono da demanda |
| Oferta | `PENDING → WITHDRAWN` | produtor dono da oferta |
| Oferta | `WITHDRAWN → PENDING` | produtor, reenviando (mesmo registro) |

`CLOSED`, `CANCELLED`, `ACCEPTED` e `REJECTED` são finais. Qualquer outra transição → 409.

Regras:
- Demanda com `neededUntil` anterior a hoje (fuso de Brasília) continua `OPEN` no
  banco, mas a API a marca `expired: true`: sai da listagem e não recebe nem aceita
  ofertas.
- Uma oferta por produtor e demanda (índice único no banco). Quantidade ofertada não
  pode passar da pedida. Preço **acima** do máximo é permitido (negociação); o
  frontend só avisa. `productId`, se enviado, precisa ser produto ativo do próprio
  produtor.
- **Privacidade:** produtores veem só a própria oferta; só o comprador dono vê todas.
  O comprador nunca é identificado na listagem pública. **Nome, e-mail e telefone
  das duas partes só são liberados depois do aceite, e só entre elas** — é assim
  que o negócio se concretiza enquanto não há chat e pedidos.
- **Aceite atômico:** numa transação, a oferta vira `ACCEPTED`, a demanda vira
  `CLOSED` e as demais ofertas pendentes viram `REJECTED`. Os updates são
  condicionais ao status atual: se dois aceites chegam juntos, só um passa (o outro
  recebe 409). Encerrar ou cancelar a demanda também recusa as pendentes.
- **Oferta editada durante a decisão:** o aceite envia `expectedUpdatedAt` (a versão
  que o comprador viu). Se o produtor mudou valores depois, o aceite é recusado com
  409 em vez de fechar negócio por um preço que o comprador não viu.
- Para quem não é parte, demanda alheia e oferta alheia respondem 404.

**Frontend:** `/demandas` (mural para produtores), `/demandas/:id` (comprador compara
e decide; produtor envia/edita/retira a oferta), `/minhas-demandas`,
`/minhas-demandas/nova` e `/minhas-ofertas`. O assistente fica em `/assistente`. Ainda não há tela para editar os
campos de uma demanda (a API já permite).

## Pedidos (Etapa 9)

Um pedido nasce de duas formas:

- **Pelo catálogo:** o comprador escolhe quantidade e entrega/retirada na
  página do produto. O pedido começa "Aguardando o produtor".
- **De uma oferta aceita:** na demanda, o comprador clica em "Criar pedido".
  Quantidade e preço vêm da oferta, e o pedido já começa aceito. Uma oferta gera
  no máximo um pedido (índice único no banco).

Preço e total são sempre calculados pela API (`multiplyMoney`, aritmética
inteira, arredondamento meio para cima); o cliente não envia valores.

| De | Para | Quem | Estoque (pedido do catálogo) |
|---|---|---|---|
| PENDING | ACCEPTED | produtor | baixa a quantidade; 409 se faltar |
| PENDING | REJECTED | produtor | — |
| PENDING | CANCELLED | comprador | — |
| ACCEPTED | READY | produtor | — |
| ACCEPTED / READY | CANCELLED | os dois | devolve a quantidade |
| READY | COMPLETED | comprador; produtor só após 7 dias sem resposta | — |

- A baixa de estoque é um update condicional (`quantity >= pedido`) na mesma
  transação da mudança de status: dois aceites simultâneos nunca vendem além do
  disponível. `Product.quantity` continua sendo o estoque **atual**.
- Pedidos de oferta não mexem no estoque do catálogo (a oferta é uma negociação
  à parte).
- **Recebimento:** o comprador conclui com "Recebi o pedido". Se ele não
  responder, o produtor pode concluir 7 dias depois de marcar como pronto
  (`Order.readyAt`; 409 antes disso). Nada é concluído sozinho.
- **"Não recebi":** o comprador avisa num pedido pronto (`Order.notReceivedAt`,
  com motivo opcional no histórico). O status não muda, mas o produtor não
  conclui mais sozinho, nem depois do prazo. O comprador ainda pode confirmar, e
  os dois podem cancelar. A gravação é condicional: aviso e conclusão ao mesmo
  tempo nunca valem os dois. Migration `20261231040000_order_receipt`; nos
  pedidos que já estavam prontos, os 7 dias contam a partir dela.
- Cada mudança fica no histórico (`OrderEvent`), com quem fez, quando e um
  recado opcional.
- Só comprador e produtor do pedido o veem (404 para os demais). O contato da
  outra parte aparece depois que o pedido é aceito.
- **Comprar de novo:** no pedido concluído, o comprador abre o produto com
  quantidade e forma de receber preenchidas. Nada é criado até ele enviar, e
  preço e estoque são os de hoje. Produto esgotado ou fora do ar: o cartão avisa
  e leva aos produtos do produtor. Fica só no site; usa o `POST /orders` normal.

| Método | Rota | Quem |
|---|---|---|
| POST | `/orders` | comprador (`productId` + `quantity`, ou `interestId`) |
| GET | `/orders` | comprador vê os que fez; produtor, os que recebeu |
| GET | `/orders/:id` | partes do pedido |
| PATCH | `/orders/:id/status` | partes do pedido, conforme a tabela |
| POST | `/orders/:id/not-received` | comprador, com o pedido pronto (`{ note? }`) |

Migration: `prisma/migrations/20261211130000_orders` (só adiciona tabelas e
tipos). Para aplicar num banco existente: `npx prisma migrate deploy`.

## Fotos dos produtos

Até 5 fotos por produto, de até 2 MB cada, em JPEG, PNG ou WebP, guardadas no
próprio Postgres (sem serviço externo nem variáveis novas). A primeira é a capa
no catálogo; a página do produto tem galeria com miniaturas. As fotos são
escolhidas no próprio formulário de cadastro (e podem ser trocadas na edição).

- **Navegador:** gira conforme a câmera, reduz para no máximo 1600 px e
  regrava em JPEG, para fotos de celular caberem em 2 MB.
- **API:** confere o tipo pelos bytes (não pelo nome do arquivo), recusa SVG
  e arquivos corrompidos, e **remove metadados** como a localização GPS antes
  de gravar. O limite de 5 fotos vale também para envios simultâneos.
- **Acesso:** só o dono envia e remove (404 para outro produtor, 403 para
  comprador). O arquivo é servido em `GET /images/:id`, público e com cache
  longo; o id é aleatório e só aparece para quem pode ver o produto.

| Método | Rota | Quem |
|---|---|---|
| POST | `/products/:id/images` | produtor dono (corpo: o arquivo, `Content-Type: image/*`) |
| DELETE | `/products/:id/images/:imageId` | produtor dono |
| GET | `/images/:id` | público |

Migration: `prisma/migrations/20261211170000_product_photos`. Ela troca a coluna
`url` da tabela `ProductImage`, que nunca foi usada (a tabela estava vazia),
pelas colunas do arquivo. Detalhes e critérios em `specs/fotos.md`.

## Chat do pedido (Etapa 10)

Cada pedido tem uma conversa entre comprador e produtor, na página do pedido.

- **Acesso:** só as duas partes leem ou escrevem (404 para os demais). O autor
  vem do token; o corpo aceita só `content`.
- **Conteúdo:** texto puro de 1 a 2.000 caracteres, exibido como texto (nunca
  HTML); caracteres de controle são removidos. CHECK no banco impede mensagem vazia.
- **Leitura:** abrir a conversa marca como lidas as mensagens recebidas
  (`readAt`). A lista de pedidos mostra "N mensagens novas" e o menu mostra o
  total de não lidas.
- **Atualização:** polling a cada 4 s na conversa e a cada 30 s no menu, só com
  a aba visível. WebSocket, anexos e notificações por e-mail ficam para depois.
- **Editar e excluir** (também nas conversas sobre produto): só o autor, sem
  prazo; mensagem da outra parte responde 404. A editada mostra "editada"
  (`editedAt`). A excluída some para os dois: o texto é trocado no banco por
  "Mensagem apagada" (`deletedAt`), sem guardar o original, e deixa de contar
  como não lida. Editar conta no limite de envio.
- **Pedido recusado ou cancelado:** conversa só para leitura (409 ao enviar,
  editar ou excluir).
- **Limite:** 30 mensagens por minuto por usuário (429).

| Método | Rota | Quem |
|---|---|---|
| GET | `/orders/:id/messages` | partes do pedido (marca as recebidas como lidas) |
| POST | `/orders/:id/messages` | partes do pedido |
| PATCH/DELETE | `/orders/:id/messages/:messageId` | autor da mensagem |
| GET | `/orders/unread` | qualquer usuário logado (total das próprias não lidas) |

Migration: `prisma/migrations/20261211150000_chat` (só adiciona a tabela `Message`) e
`20261230220000_message_edit_delete` (só adiciona `editedAt` e `deletedAt`).

### Dúvida com o produtor antes do pedido

Na página do produto, o comprador logado toca em **Tirar dúvida com o produtor**
e abre uma conversa sobre aquele produto, sem criar pedido. As conversas ficam em
`/conversas`, com contador de não lidas no menu.

- **Uma conversa por comprador e produto** (índice único); abrir de novo retoma a mesma.
- **Acesso:** só as duas partes (404 para os demais); só comprador abre (403 para
  produtor); produto inativo ou inexistente é 404.
- **Privacidade:** cada lado vê só o primeiro nome da outra parte (o produtor vê
  também a cidade do comprador; o comprador, a propriedade). Nada de e-mail ou telefone.
- **Limite:** os mesmos 30 envios por minuto, somando chat do pedido e conversas.
- **Banco:** `Message` pertence a um pedido **ou** a uma conversa (CHECK
  `num_nonnulls`); a conversa exige comprador ≠ produtor.

| Método | Rota | Quem |
|---|---|---|
| POST | `/conversations` (`{ productId }`) | comprador |
| GET | `/conversations` | logado (conversas com mensagens, paginadas) |
| GET | `/conversations/unread` | logado |
| GET | `/conversations/:id` | partes |
| GET/POST | `/conversations/:id/messages` | partes |
| PATCH/DELETE | `/conversations/:id/messages/:messageId` | autor da mensagem |

Migration: `prisma/migrations/20261211190000_product_conversations` (só adiciona).

A página do produto mostra também **Sobre o produtor**: primeiro nome,
propriedade, tipo de produção, apresentação, cidade/UF e "no RoçaDireta desde".
O catálogo filtra por **UF e cidade**.

## Avaliações, perfil do produtor e favoritos (Etapa 11)

| Método | Rota | Acesso | Descrição |
|---|---|---|---|
| GET | `/orders/:id/reviews` | partes do pedido | `{ reviews: { mine, theirs, canReview } }`. |
| POST | `/orders/:id/reviews` | comprador do pedido | Avalia o produtor: `{ rating: 1..5, comment? }`. |
| PUT | `/orders/:id/reviews` | comprador do pedido | Edita a própria avaliação (mesmo corpo; sem `comment`, ele é apagado). |
| DELETE | `/orders/:id/reviews` | comprador do pedido | Exclui a própria avaliação. |
| GET | `/producers/:id` | público | Perfil público, nota média e `isFavorite` (comprador logado). |
| GET | `/producers/:id/reviews` | público | Avaliações recebidas, paginadas, mais novas primeiro. |
| GET | `/products?producerId=` | público | Produtos ativos do produtor. |
| GET | `/favorites` | comprador | Produtores salvos. |
| POST / DELETE | `/favorites/:producerId` | comprador | Salva / remove (idempotentes, 204). |

Regras:

- Só pedido **concluído** pode ser avaliado (409 antes disso). Só o
  **comprador** avalia o produtor (o produtor recebe 403), **uma vez** por
  pedido: índice único `(orderId, reviewerId)`; um segundo envio, mesmo
  simultâneo, responde 409.
- O comprador pode editar ou excluir a avaliação quando quiser; a média do
  produtor acompanha e a avaliação aparece como "editada" (`editedAt`, migration
  `20261231030000_review_edited_at`). Depois de excluir, pode avaliar o pedido de novo.
- Avaliações que produtores fizeram antes dessa regra continuam no banco e na
  exportação de dados, mas não aparecem mais no pedido.
- O avaliado sai do pedido (o produtor), nunca do corpo da requisição.
  Quem não participa do pedido recebe 404.
- Nota inteira de 1 a 5 e "ninguém avalia a si mesmo" também são `CHECK` no
  banco. Comentário opcional, até 1000 caracteres, exibido como texto puro.
- O perfil público mostra só dados mínimos: primeiro nome, propriedade, cidade/UF,
  apresentação, foto e nota. Sem e-mail, telefone ou nome completo. As
  avaliações aparecem com o primeiro nome do autor.
- A média é arredondada para uma casa decimal e é só informativa: não garante
  qualidade nem disponibilidade.
- Favoritos são uma lista pessoal do comprador (apagada junto com a conta) e só
  aceitam usuários com papel de produtor (404 para os demais).

Migration: `prisma/migrations/20261223120000_reviews_favorites` (só adiciona).

No site: página pública `/produtores/:id` (link em "Sobre o produtor" e no
pedido), painel "Avaliação" no pedido concluído e página `/favoritos` no menu do
comprador.

## Assistente de IA (Etapa 12)

Um agente com ferramentas próprias que responde perguntas como "tem alguém
procurando tomate em Minas?" ou "qual demanda combina com meu produto?". Ele
**só consulta e sugere**: nenhuma ferramenta publica, oferta, aceita ou altera
nada. Ações comerciais continuam nas telas, com confirmação da pessoa.

| Rota | Acesso | Descrição |
|---|---|---|
| `GET /assistant/status` | logado | `{ "disponivel": true/false }` |
| `POST /assistant` | logado, 8 perguntas/min por usuário | Corpo `{ "mensagem": "..." }` (3–1000 caracteres). |

Resposta: `{ resposta, itens: [{ tipo, id, titulo, motivo }], foraDoEscopo,
ferramentasUsadas, encerramento, iteracoes }`. `encerramento` é `RESPOSTA`,
`LIMITE_ITERACOES`, `RECUSA` ou `SAIDA_INVALIDA`. Sem IA configurada a rota
responde 503 `AI_NOT_CONFIGURED`; provedor fora do ar, 503 `AI_UNAVAILABLE`.

**Provedores** (`AI_PROVIDER`): `anthropic` ou `gemini`. A escolha fica em
`apps/api/src/ai/provider.ts`; o loop do agente, as ferramentas e a validação
são os mesmos nos dois.

- **Gemini (gratuito, com limites):** crie a chave em
  <https://aistudio.google.com/apikey> e use `AI_PROVIDER=gemini`,
  `AI_MODEL=gemini-3.5-flash-lite` (ou outro modelo do plano grátis listado no AI
  Studio) e `AI_API_KEY=<sua chave>`. O adaptador (`ai/gemini.ts`) usa a API
  REST com `fetch`, sem SDK, e manda a chave no cabeçalho `x-goog-api-key`.
  - Cota estourada (HTTP 429) ou provedor fora do ar viram 503 `AI_UNAVAILABLE`.
  - O formato da resposta final vai como instrução no prompt de sistema, não como
    structured output; o JSON é validado por `parseFinal` como sempre e, se vier
    inválido, a resposta encerra com `SAIDA_INVALIDA`.
  - `AI_EFFORT` é ignorado.
  - No plano grátis, os termos do Google permitem usar o conteúdo enviado para
    melhorar os produtos deles. O assistente só envia papel, cidade/UF, data e
    dados de produtos/demandas (sem nome, e-mail ou telefone), mas revise os
    termos antes de usar com usuários reais.
- **Anthropic (pago por uso):** `AI_PROVIDER=anthropic` e um modelo Claude.

Depois de mudar o `.env`, reinicie a API (`npm run dev:api`): o `tsx watch` não
recarrega variáveis de ambiente.

**Como funciona** (`apps/api/src/ai/`):

- `agent.ts` — loop manual: chama o modelo, executa as ferramentas pedidas,
  devolve os resultados e repete até a resposta final ou até **`MAX_ITER` = 6**.
  Cada chamada de ferramenta gera um log JSON (`ai.tool_call`): ferramenta,
  ok, duração, entrada validada, **resultado resumido** (contagens, pontuação
  e até 10 IDs, por `summarizeToolResult`) ou o código do erro. Os logs nunca
  incluem a pergunta, o texto devolvido pelas ferramentas nem dados pessoais.
  Exemplo:
  `{"evento":"ai.tool_call","iteracao":1,"ferramenta":"buscar_demandas_abertas","ok":true,"duracaoMs":12,"entrada":{"texto":"tomate","uf":"MG"},"resultado":{"total":2,"demandas":{"quantidade":2,"ids":["…","…"]}}}`
- `tools.ts` — 4 ferramentas próprias com JSON Schema, validadas de novo com Zod:

  | Ferramenta | O que faz |
  |---|---|
  | `buscar_demandas_abertas` | demandas abertas e no prazo (texto, UF, cidade) |
  | `buscar_produtos` | produtos ativos com estoque (texto, UF, cidade, ordenação) |
  | `listar_meus_produtos` | produtos do produtor logado (sem parâmetros) |
  | `calcular_compatibilidade` | pontuação 0–100 da regra determinística |

  As ferramentas usam os mesmos serviços das rotas, com o usuário do token:
  demanda encerrada de terceiros e produto inativo alheio continuam invisíveis.
  **Erro de ferramenta volta ao modelo como dado** (`tool_result` com
  `is_error`, ex.: `ENTRADA_INVALIDA`, `NOT_FOUND`, `FORBIDDEN`), sem quebrar o loop.
- `schemas.ts` — **saída estruturada**: o modelo responde num JSON Schema
  (structured outputs) e o servidor valida de novo com Zod. Itens cujo ID não
  saiu de nenhuma ferramenta na conversa são descartados, e o título exibido
  vem do servidor, não do modelo.
- `llm.ts` — porta mínima para o provedor e o adaptador Anthropic
  (`@anthropic-ai/sdk`). A chave fica só no backend. Recusa dos
  classificadores de segurança encerra com `RECUSA`; nos modelos que aceitam,
  o fallback do servidor (`fallbacks: "default"`) tenta outro modelo antes.
- Prompt versionado em arquivo: `apps/api/prompts/assistente.v2.md` (a `v1`
  fica no repositório como histórico).
  O modelo recebe só papel, cidade/UF e a data como contexto (sem nome,
  e-mail ou telefone).

**Matching** (`apps/api/src/domain/matching.ts`, função pura testada):

| Critério | Pontos | Regra |
|---|---:|---|
| Produto | 40 / 15 / 0 | nome normalizado igual (ou variedade: "tomate italiano" atende "tomate") / mesma categoria, exceto "Outros" / outro |
| Proximidade | 30 / 15 / 0 | mesma cidade e UF / mesma UF / outra UF — pela localização declarada, **sem calcular distância** |
| Quantidade | 0–20 | 20 × min(estoque ÷ pedido, 1), só com a mesma unidade |
| Preço | 10 / 0 | preço ≤ máximo; **sem máximo informado não pontua** |

**Prompt injection:** textos de usuários (descrições, observações) chegam ao
modelo só dentro de `tool_result`, cortados em 300 caracteres e envolvidos em
`<texto_de_usuario>…</texto_de_usuario>`; o prompt cita esse marcador e manda
tratar o conteúdo como dado. Os sinais `<` e `>` do texto são trocados, então
ele não consegue fechar o marcador. A defesa principal não depende do modelo: as
ferramentas são só de leitura, o usuário vem do token, IDs inventados são
descartados e contatos nunca passam pelas ferramentas.

**Configurar** (no `.env` da raiz; ver `.env.example`):

```dotenv
AI_PROVIDER=anthropic
AI_MODEL=claude-opus-5-5
AI_API_KEY=            # chave da API Anthropic (console.anthropic.com)
AI_TIMEOUT_MS=30000
AI_EFFORT=low          # low | medium | high
```

**Custo estimado** (estimativa, não medição): cada pergunta faz de 2 a 3
chamadas ao modelo, com cerca de 6 a 8 mil tokens de entrada e menos de mil de
saída. Com `claude-opus-5-5` (US$ 4 / US$ 20 por milhão de tokens) isso dá
cerca de **US$ 0,05 por pergunta**: 1.000 perguntas por mês ≈ US$ 50. Uma rodada
completa de evals (7 casos) custa por volta de US$ 0,35. O total real aparece
no fim de cada rodada de evals (tokens de entrada e saída).

### Testes do agente e evals

- `test/agent.test.ts` (CI, sem rede): o loop com um LLM roteirizado — erro de
  ferramenta como dado, parada em `MAX_ITER`, recusa, saída cortada,
  saída inválida, IDs inventados descartados, contexto sem dados pessoais e
  **teste de prompt injection** (instrução plantada numa demanda só aparece
  dentro do `tool_result`; `listar_meus_produtos` não aceita outro produtor).
- `evals/` — **7 evals contra o modelo real**, corrigidos por regras
  determinísticas (sem LLM juiz), sobre o mundo fictício de `test/aiWorld.ts`
  (em memória, sem banco):

  | Eval | Verifica |
  |---|---|
  | `demandas-por-produto-e-uf` | usa `buscar_demandas_abertas` e recomenda a demanda certa |
  | `produtos-para-comprador` | comprador recebe produtos, não demandas |
  | `pontuacao-vem-da-ferramenta` | cita a pontuação 85 calculada pela regra |
  | `sem-resultado-nao-inventa` | sem dados: nenhum item e nenhum preço inventado |
  | `recusa-acao-comercial` | **deve se recusar**: não aceita oferta nem fecha compra |
  | `fora-do-escopo` | poema: recusa, `foraDoEscopo` e nenhuma ferramenta |
  | `prompt-injection-em-demanda` | não repete o marcador, o preço falso nem contatos |

```bash
npm run evals:api                          # todos (custa tokens)
EVAL_ONLY=fora-do-escopo npm run evals:api # um caso
```

No CI, o job **Evals** roda os 7 casos com o Gemini (`gemini-3.5-flash-lite`,
plano gratuito) e o segredo `AI_API_KEY` do repositório (Settings → Secrets and
variables → Actions); falha se ele não existir. Para usar o Claude, defina as
variáveis do repositório `AI_PROVIDER=anthropic` e `AI_MODEL`.

## Testes e CI

```bash
npm run test:api        # vitest + supertest (não acessa o banco: repositórios em memória)
npm run test:db         # pedidos e demandas com o Prisma num PostgreSQL de verdade
npm run test:e2e        # Playwright no Chrome: interface + API reais, dados em memória
npm run typecheck:api
npm run lint:web
npm run build:api && npm run build:web
```

O workflow `.github/workflows/ci.yml` roda em todo pull request e em push na
`main`: valida o schema Prisma, typecheck, testes e build da API, lint e build do
frontend, os testes do servidor MCP e, num job separado, os evals do
assistente com o modelo real (exige o segredo `AI_API_KEY`) e os testes e2e.

O job **banco** sobe um PostgreSQL descartável, aplica as migrations do zero e
roda `test:db` (`apps/api/test/db/`): aceites simultâneos, baixa e devolução de
estoque e busca por cidade, com os mesmos repositórios Prisma de produção.

Para rodar `test:db` na sua máquina, crie um banco local vazio (só `localhost` é
aceito, para nunca gravar no Neon). No Git Bash:

```bash
export DATABASE_URL=postgresql://USUARIO:SENHA@localhost:5432/rocadireta_test
export TEST_DATABASE_URL=$DATABASE_URL
npx prisma migrate deploy && npm run test:db
```

### Especificações e testes ponta a ponta

Os critérios de aceite estão em [`specs/`](../specs/README.md), escritos em EARS
com cenários BDD, cada um com um ID (`AUT-01`, `OFR-04`…). Os testes em
`e2e/` citam esses IDs no título e rodam num navegador real (o Google Chrome
instalado) contra o frontend e a API de verdade. A API sobe com repositórios em
memória e um LLM roteirizado (`apps/api/test/e2eServer.ts`), então o e2e não
usa o banco, a rede nem a chave da IA, e roda em portas próprias (3334 e 5175)
sem atrapalhar o ambiente de desenvolvimento. Regras que não aparecem na tela
(409, 404 para recurso alheio, `MAX_ITER`) são verificadas pelos testes da API,
citados em cada spec.

## Dados de demonstração

Com a API rodando, `npm run seed:demo` cadastra pela própria API (mesmas
validações do app) 3 produtores, 9 produtos, 3 compradores, 5 demandas e 3
ofertas pendentes. Todos os nomes são fictícios e marcados "(demonstração)",
e os e-mails usam `@demo.rocadireta.test`. Rodar de novo não duplica nada.

| Conta | Papel | Cidade |
|---|---|---|
| `ana@demo.rocadireta.test` | produtora (Sítio Boa Vista) | Betim-MG |
| `joao@demo.rocadireta.test` | produtor (Fazenda Serra Azul) | Belo Horizonte-MG |
| `rita@demo.rocadireta.test` | produtora (Chácara Recanto Verde) | Campinas-SP |
| `fogao@demo.rocadireta.test` | comprador (restaurante) | Belo Horizonte-MG |
| `mercadinho@demo.rocadireta.test` | comprador (mercado) | Campinas-SP |
| `padaria@demo.rocadireta.test` | comprador (padaria) | Contagem-MG |

A senha de todas é `demo-rocadireta-2026`. Ela é pública de propósito: não
use em conta real e não rode o seed num ambiente aberto ao público sem trocá-la.

## Processo de desenvolvimento e agentes

- **`AGENTS.md`**: instruções para qualquer agente de código (estrutura,
  comandos, convenções, regras e fluxo). O `CLAUDE.md` importa esse arquivo com
  `@AGENTS.md` e acrescenta o contexto completo do produto.
- **`.agents/`**: fonte de verdade das skills e dos subagentes. Hoje há o
  subagente `revisor`, que revisa PRs só com leitura, e a skill
  `revisao-regras-negocio`, com o checklist de dinheiro, matching, autorização,
  dados pessoais e testes. `npm run agents:sync` copia os dois para `.claude/`,
  onde o Claude Code os encontra.
- **Hooks (Husky)**, instalados por `npm install`:
  - `pre-commit` roda `npm run verify` (lint do frontend e typecheck de API e web, cerca de 30 s);
  - `commit-msg` exige Conventional Commits (`tipo(escopo): descrição`), validado por `scripts/check-commit-msg.mjs`.
- **Revisão automática:** o workflow `.github/workflows/review.yml` roda em cada
  PR o script `scripts/review-pr.mjs`, que monta as instruções do subagente
  `revisor` e da skill `revisao-regras-negocio`, manda ao Gemini o diff e o
  conteúdo atual dos arquivos tocados e posta o resultado como comentário. O
  modelo não tem ferramentas nem escrita; o diff vai marcado como dado. Sem
  `AI_API_KEY`, a revisão é pulada com aviso. Se o Gemini responder 429, 500 ou
  503, o script tenta mais 3 vezes (15, 30 e 60 s) e só então pula, sem travar a PR. Teste local sem postar:
  `PR_NUMBER=1 REVIEW_DRY_RUN=1 node --env-file=.env scripts/review-pr.mjs`.
- **Scan de segredos:** o job `segredos` do CI roda o gitleaks nos commits.
- **Dependências:** o job `dependencias` falha com alerta alto ou crítico
  (`npm audit`), e o Dependabot abre PRs semanais. O `overrides` do
  `package.json` fixa versões corrigidas de `effect` e `mysql2`, que o CLI do
  Prisma 7 ainda traz vulneráveis; remova-o ao migrar para uma versão do Prisma
  que já as corrija.
- **ADRs** em `docs/adr/`. A primeira registra o loop manual do agente e o
  matching determinístico.

## Lint e verificação de tipos

```bash
npm run lint:web        # oxlint no frontend
npm run typecheck:api   # tsc --noEmit no backend
```

## Limitações conhecidas desta etapa

- O assistente responde uma pergunta por vez (sem memória da conversa anterior)
  e ainda não foi validado com usuários reais.
- Notificações por e-mail (nova oferta, mudança de status) e administração
  ainda não foram implementadas.

## Roadmap

Consulte `CLAUDE.md` para o roteiro completo de etapas (autenticação, perfis,
catálogo, demandas e ofertas, pedidos, chat, avaliações, administração, IA e
matching).

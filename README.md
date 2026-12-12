<div align="center">

# 🌱 RoçaDireta

**Do produtor para quem compra.**

Marketplace rural que liga quem planta a quem compra, sem intermediário,
com um assistente de IA que ajuda a encontrar negócio.

[**Acessar o site**](https://roca-direta.vercel.app) ·
[API](https://rocadireta.onrender.com/health) ·
[Documentação técnica](docs/documentacao-tecnica.md)

![React](https://img.shields.io/badge/React_19-20232A?logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js_22-339933?logo=nodedotjs&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma_7-2D3748?logo=prisma&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_v4-06B6D4?logo=tailwindcss&logoColor=white)
![Gemini](https://img.shields.io/badge/IA-Gemini_%7C_Claude-8E75B2?logo=googlegemini&logoColor=white)

![Página inicial do RoçaDireta](docs/images/home.webp)

</div>

## O problema

Meus pais trabalham com agricultura familiar e produzem mandioca, banana,
tomate, laranja, hortaliças, amendoim, café, feijão e mais. Produzir eles
sabem; o difícil é **divulgar** e **vender**. Pedi que eles contassem como é
hoje ([relato completo](docs/problema-real.md)):

> "Muitas vezes, os clientes precisam entrar em contato para saber quais
> produtos estão disponíveis. Não temos uma plataforma própria para divulgar a
> produção, os preços e as quantidades disponíveis."

> "Quando há muitos produtos disponíveis e poucos compradores, às vezes é
> necessário reduzir o preço para evitar que os alimentos estraguem."

**Quanto custa hoje**, nas palavras deles:

| | |
|---|---|
| **Tempo** | cerca de **8 horas por semana** com divulgação, conversas, negociação e entregas (estimativa da família): umas 35 horas por mês que poderiam ir para outras atividades da propriedade |
| **Preço** | quando sobra produto, o preço cai: no exemplo deles, de **R$ 5,00 para R$ 3,50 o quilo**, 30% a menos |
| **Perda** | alimentos que amadurecem sem comprador a tempo; eles estimam, como hipótese, **cerca de 20 kg de hortaliças e tomates em um mês** |

Hoje eles vendem para conhecidos, vizinhos e pequenos compradores da região,
sem uma vitrine, e dependem de intermediários para alcançar mais gente. Do
outro lado, quem compra (um restaurante, um mercadinho) não tem onde dizer o
que precisa para os produtores perto de si.

## A solução

O RoçaDireta junta os dois lados por **dois caminhos de negócio**:

- **Oferta:** o produtor anuncia o que colheu, com fotos, preço, quantidade e
  forma de entrega. O comprador encontra, conversa e faz o pedido.
- **Demanda reversa:** o comprador publica o que precisa, com quantidade, prazo
  e preço máximo. Os produtores da região mandam ofertas e o comprador escolhe a
  melhor.

O objetivo é provar que pessoas conseguem fechar negócios reais e
recorrentes, e não só mostrar telas: do anúncio à conversa, do pedido à
entrega.

> Projeto de portfólio, com entrega e Demo Day em 17/12/2026.

## Veja funcionando

![Navegação de quem compra: página inicial, catálogo, busca por tomate, página do produto, pedido com chat e assistente](docs/images/demo.gif)

<sub>Gravado com dados de demonstração.</sub>

## Telas

<sub>Todas as capturas usam contas e produtos de demonstração, marcados
"(demonstração)", no ambiente de testes (API com dados em memória). Por isso
os produtos aparecem sem foto e a resposta do assistente vem de um modelo
roteirizado, não do Gemini.</sub>

### Para todo mundo

| Página inicial | Catálogo com busca e filtros |
|---|---|
| ![Página inicial com toldo listrado, busca e foto da colheita](docs/images/home.webp) | ![Catálogo com categorias, filtros de UF e cidade e preços em plaquinhas](docs/images/catalogo.webp) |
| **Página do produto** | **Criar conta** |
| ![Página do Tomate italiano com preço, estoque, local e formulário de pedido](docs/images/produto.webp) | ![Cadastro com escolha entre comprar e vender e foto de perfil](docs/images/cadastro.webp) |
| **Entrar** | **Assistente com IA** |
| ![Tela de entrar com e-mail e senha](docs/images/entrar.webp) | ![Assistente respondendo quais produtos estão à venda, com links para cada um](docs/images/assistente.webp) |

### Para quem compra

| Ofertas recebidas numa demanda | Pedido com chat e histórico |
|---|---|
| ![Demanda de alface com duas ofertas de produtores para aceitar ou recusar](docs/images/demanda-ofertas.webp) | ![Pedido de tomate aceito, com contato do produtor, conversa e histórico](docs/images/pedido.webp) |

### Para quem produz

| Demandas de compradores | Pedidos recebidos |
|---|---|
| ![Lista de demandas abertas de restaurantes e mercados](docs/images/demandas.webp) | ![Pedidos recebidos com status e total de cada um](docs/images/pedidos.webp) |
| **Conversa antes do pedido** | **Meus produtos** |
| ![Conversa sobre o queijo minas entre o mercadinho e a produtora](docs/images/conversa.webp) | ![Lista dos produtos da produtora com editar e desativar](docs/images/meus-produtos.webp) |
| **Novo produto** | **Minha conta** |
| ![Formulário de novo produto com fotos, categoria, preço e quantidade](docs/images/novo-produto.webp) | ![Dados da conta da produtora](docs/images/minha-conta.webp) |

### No celular

| Página inicial | Catálogo | Pedido |
|---|---|---|
| ![Página inicial no celular](docs/images/mobile.webp) | ![Catálogo no celular](docs/images/mobile-catalogo.webp) | ![Detalhe do pedido no celular](docs/images/mobile-pedido.webp) |

## Funcionalidades

**Para quem compra**
- 🔎 Catálogo com busca, categorias, filtro por UF/cidade, entrega e ordenação
- 📝 Demandas de compra: diga o que precisa e receba ofertas
- 💬 "Converse com o vendedor" antes de pedir, e chat dentro de cada pedido
- 📦 Pedidos com histórico de status, do aceite à entrega

**Para quem produz**
- 🧺 Anúncios com até 5 fotos, preço, estoque e formas de entrega
- 📣 Demandas abertas da região para enviar ofertas
- 🏡 Perfil com foto, nome da propriedade, tipo de produção e slogan

**Para todos**
- 🤖 Assistente de IA que busca produtos e demandas nos dados reais
- 🔐 Cadastro, login, redefinição de senha por e-mail e troca de senha
- 📱 Interface mobile-first, acessível por teclado e leitor de tela

## Tecnologias

| Camada | Tecnologias |
|---|---|
| **Front-end** | React 19, TypeScript (strict), Vite, Tailwind CSS v4, React Router |
| **Back-end** | Node.js 22, Express 5, TypeScript (strict), Zod 4, JWT (jose), scrypt |
| **Banco** | PostgreSQL (Neon), Prisma 7, migrations versionadas com `CHECK` constraints |
| **IA** | Google Gemini (plano gratuito) e Anthropic Claude, com a mesma interface |
| **E-mail** | Nodemailer (SMTP) |
| **Qualidade** | Vitest e Supertest, Playwright, oxlint, Husky, GitHub Actions |
| **Deploy** | Vercel (site) e Render (API) |

## Arquitetura

```mermaid
flowchart LR
    U([Produtor ou comprador]) --> W["Site<br/>React + Vite<br/>(Vercel)"]
    W -- "HTTPS + JWT" --> A["API própria<br/>Express + Zod<br/>(Render)"]
    A --> DB[("PostgreSQL<br/>Neon + Prisma")]
    A --> AG["Agente<br/>loop com MAX_ITER = 6"]
    AG <--> LLM["LLM<br/>Gemini ou Claude"]
    AG --> T["4 ferramentas<br/>só de leitura"]
    T --> DB
    A --> M["E-mail SMTP<br/>(redefinir senha)"]
```

A chave da IA, a do banco e a do e-mail ficam só na API, em variáveis de
ambiente. O site nunca fala com o modelo: ele chama a API, que roda o agente.

## Inteligência artificial no produto

O assistente responde perguntas como *"tem alguém procurando tomate em
Minas?"* ou *"qual demanda combina com meu produto?"*. Ele é um **agente com
ferramentas próprias**, construído sem framework:

```
pergunta → modelo → pede uma ferramenta → servidor executa e valida → resultado
          ↑                                                            │
          └──────────────── até a resposta final (no máximo 6 voltas) ─┘
```

- **Quatro ferramentas, todas só de leitura:**
  - `buscar_demandas_abertas`;
  - `buscar_produtos`;
  - `listar_meus_produtos`;
  - `calcular_compatibilidade`.

  Cada uma tem JSON Schema e é validada de novo com Zod.
- **A IA só sugere.** Nenhuma ferramenta publica, faz oferta, aceita, muda
  preço ou fecha compra: essas ações continuam nas telas, com confirmação da
  pessoa.
- **Matching determinístico:** a pontuação de compatibilidade (0 a 100) vem de
  uma função pura e testada:
  - produto: 40 pontos;
  - proximidade: 30 pontos;
  - quantidade: 20 pontos;
  - preço: 10 pontos.

  O modelo explica a pontuação, mas não pode alterá-la. Sem localização
  confiável, a proximidade não pontua: a distância nunca é inventada.
- **Saída do modelo tratada como entrada não confiável:**
  - a resposta é validada por schema;
  - itens com ID que não veio de uma ferramenta são descartados;
  - o título exibido vem do servidor.
- **Defesa contra prompt injection:**
  - textos de usuários chegam ao modelo só como dado, cortados;
  - o usuário vem sempre do token;
  - contatos nunca passam pelas ferramentas.
- **Privacidade:** o modelo recebe só o papel, a cidade/UF e a data, nunca
  nome, e-mail ou telefone.
- **Cada chamada de ferramenta é registrada** num log JSON com ferramenta,
  argumentos, duração e resultado resumido (contagens, pontuação e IDs, nunca
  texto de outros usuários).
- **Evals contra o modelo real:** 7 casos corrigidos por regras
  determinísticas, sem LLM juiz:
  - recomenda a demanda certa;
  - não inventa preço;
  - recusa ação comercial;
  - recusa pedido fora do escopo;
  - resiste a prompt injection.
- **Provedor trocável:** Gemini ou Claude por variável de ambiente, com o mesmo
  loop e as mesmas validações. As decisões estão no
  [ADR 0001](docs/adr/0001-agente-com-loop-manual-e-matching-deterministico.md).

## IA no processo de desenvolvimento

O projeto foi construído com **Claude Code** como par de programação, seguindo
uma metodologia que mantém a pessoa no controle e cada mudança verificável:

- **Contexto versionado:**
  - [`CLAUDE.md`](CLAUDE.md) guarda a especificação do produto, as regras de
    negócio e de segurança e o roadmap em etapas;
  - [`AGENTS.md`](AGENTS.md) traz as convenções para qualquer agente de código
    (Claude Code, Codex, Cursor).
- **Especificação antes do código:**
  - os critérios de aceite ficam em [`specs/`](specs/README.md), escritos em
    **EARS** com cenários **BDD**, cada um com um ID (ex.: `SEN-03`);
  - os testes Playwright citam esses IDs no título.
- **Etapas pequenas e verificáveis:**
  - uma branch por funcionalidade;
  - Conventional Commits;
  - o hook `pre-commit` roda lint e checagem de tipos;
  - a IA não afirma que algo passou sem ter rodado.
- **Subagente revisor e skill própria:**
  - em [`.agents/`](.agents), o subagente `revisor` usa a skill
    `revisao-regras-negocio`, que procura erros em dinheiro, matching,
    autorização e dados pessoais;
  - ele roda localmente no Claude Code e **automaticamente em cada pull
    request**, comentando os achados; as correções citam `(review #N)` no
    commit.
- **Testes que conferem o cenário negativo:**
  - toda regra crítica tem teste do caminho proibido;
  - exemplos: recurso alheio responde 404, link de senha usado não vale de
    novo, foto falsa é recusada.
- **Servidor MCP próprio:** [`meu-mcp-server/`](meu-mcp-server/README.md)
  expõe o cálculo de compatibilidade como ferramenta para agentes externos.
- **Decisões registradas** em ADRs ([`docs/adr/`](docs/adr)).

## Qualidade

| Verificação | Cobertura |
|---|---|
| Testes da API (Vitest + Supertest, sem banco) | 303 testes |
| Testes ponta a ponta (Playwright no Chrome) | 35 testes, ligados aos critérios de `specs/` |
| Evals do assistente (modelo real) | 7 casos |
| CI (GitHub Actions) | schema, tipos, lint, testes, build, evals, e2e e scan de segredos (gitleaks) em todo pull request |
| Revisão | agente `revisor` comenta em cada pull request |

Algumas decisões de segurança:
- senhas com `scrypt`;
- fotos conferidas pelo conteúdo real e gravadas sem metadados de GPS;
- link de redefinição de senha de uso único, com só o hash do token guardado;
- limite de tentativas no login e na troca de senha;
- recurso de outra pessoa responde 404, sem confirmar que ele existe.

## Custo por mês

Hoje o projeto roda **sem custo**, nos planos gratuitos:

| Serviço | Uso | Custo hoje | Limite que importa |
|---|---|---|---|
| Vercel (Hobby) | site | R$ 0 | uso pessoal, sem fins comerciais |
| Render (Free) | API | R$ 0 | dorme após 15 min sem uso; a primeira requisição demora cerca de 1 min |
| Neon (Free) | banco PostgreSQL | R$ 0 | armazenamento e horas de computação limitados |
| Google Gemini (plano gratuito) | assistente, evals e revisão de PR | R$ 0 | limite de requisições por minuto e por dia |
| Gmail (SMTP) | e-mail de redefinição de senha | R$ 0 | limite diário de envios |
| GitHub Actions | CI | R$ 0 | gratuito em repositório público |

**Consumo medido do assistente:** na rodada de evals do CI, as 7 perguntas
usaram 22.595 tokens de entrada e 1.315 de saída, cerca de **3,2 mil de entrada
e 190 de saída por pergunta**. Em um plano pago, o custo do assistente cresce
com o número de perguntas; com o Claude Opus, a estimativa é de US$ 0,05 por
pergunta (detalhes na [documentação técnica](docs/documentacao-tecnica.md)).
Para um piloto com usuários reais, o primeiro gasto seria tirar a API do plano
gratuito, para ela não dormir.

## Como rodar localmente

Pré-requisitos: Node.js 22 e um banco PostgreSQL (o projeto usa o
[Neon](https://neon.tech)).

```bash
git clone https://github.com/fabyolafc/RocaDireta.git
cd RocaDireta
npm install
cp .env.example .env          # preencha DATABASE_URL e JWT_SECRET
npx prisma migrate deploy
npm run dev:api               # API em http://localhost:3333
npm run dev:web               # site em http://localhost:5173
```

O assistente de IA e o envio de e-mail são opcionais. Sem as variáveis `AI_*`
e `SMTP_*`, o resto do app funciona normalmente. Rotas, regras, comandos e
deploy estão na [documentação técnica](docs/documentacao-tecnica.md).

## Próximos passos

- Avaliações depois do pedido concluído e produtores favoritos
- Painel de administração e moderação
- Notificações e memória de conversa no assistente
- Piloto regional com produtores e compradores reais

## Quem fez o quê

Projeto individual de **Fabyola Campos**:

- **Produto:** o problema (vindo da experiência dos meus pais), o escopo do MVP
  e os critérios de aceite em `specs/`.
- **Front-end, back-end e agente:** todo o código, com o Claude Code como par
  de programação. Cada mudança passa por mim e pelo CI e, desde a PR #12,
  também pelo agente revisor.
- **Deploy e operação:** Vercel, Render e Neon.

## Autora

Desenvolvido com 💚 por **Fabyola Campos**.

[LinkedIn](https://www.linkedin.com/in/fabyola-campos) ·
[GitHub](https://github.com/fabyolafc) ·
[Portfólio](https://fabyola.netlify.app/)

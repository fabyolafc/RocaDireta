<div align="center">

# 🌱 RoçaDireta

**Do produtor para quem compra.**

Marketplace rural que liga quem planta a quem compra, sem intermediário,
com um assistente de IA que ajuda a encontrar negócio.

[**Acessar o site**](https://roca-direta.vercel.app) ·
[API](https://rocadireta.onrender.com) ·
[Documentação técnica](docs/documentacao-tecnica.md)

![React](https://img.shields.io/badge/React_19-20232A?logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js_22-339933?logo=nodedotjs&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma_7-2D3748?logo=prisma&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_v4-06B6D4?logo=tailwindcss&logoColor=white)
![Gemini](https://img.shields.io/badge/IA-Gemini-8E75B2?logo=googlegemini&logoColor=white)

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

## Veja funcionando

![Navegação de quem compra: página inicial, catálogo, busca por tomate, página do produto, pedido com chat e assistente](docs/images/demo.gif)

*Gravado com dados de demonstração.*

## Telas

*Todas as capturas usam contas e produtos de demonstração, marcados
"(demonstração)", no ambiente de testes (API com dados em memória). Por isso
os produtos aparecem sem foto e a resposta do assistente vem de um modelo
roteirizado, não do Gemini.*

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
- ⭐ Avaliação de 1 a 5 estrelas depois do pedido concluído, que dá para editar ou excluir
- ❤️ Produtores favoritos para comprar de novo

**Para quem produz**
- 🧺 Anúncios com até 5 fotos, preço, estoque e formas de entrega
- 📣 Demandas abertas da região para enviar ofertas
- 🏡 Perfil público com foto, propriedade, tipo de produção, slogan, produtos e nota média

**Para todos**
- 🤖 Assistente de IA que busca produtos e demandas nos dados reais
- 🔐 Cadastro, login, redefinição de senha por e-mail e troca de senha
- 📄 Termos de uso e política de privacidade, com aceite registrado no cadastro
- 🗂️ Baixar os próprios dados em PDF e excluir a conta em "Minha conta" (LGPD)
- 📱 Interface mobile-first, acessível por teclado e leitor de tela

## Tecnologias

| Camada | Tecnologias |
|---|---|
| **Front-end** | React 19, TypeScript (strict), Vite, Tailwind CSS v4, React Router |
| **Back-end** | Node.js 22, Express 5, TypeScript (strict), Zod 4, JWT (jose), scrypt |
| **Banco** | PostgreSQL (Neon), Prisma 7, migrations versionadas com `CHECK` constraints |
| **IA** | Google Gemini (plano gratuito) em produção; Anthropic Claude como alternativa, pela mesma interface |
| **E-mail** | API HTTP do Brevo em produção; Nodemailer (SMTP) opcional |
| **Qualidade** | Vitest e Supertest, Playwright, oxlint, Husky, GitHub Actions |
| **Deploy** | Vercel (site) e Render (API) |

## Arquitetura

```mermaid
flowchart LR
    U([Produtor ou comprador]) --> W["Site<br/>React + Vite<br/>(Vercel)"]
    W -- "HTTPS + JWT" --> A["API própria<br/>Express + Zod<br/>(Render)"]
    A --> DB[("PostgreSQL<br/>Neon + Prisma")]
    A --> AG["Agente<br/>loop com MAX_ITER = 6"]
    AG <--> LLM["LLM<br/>Gemini"]
    AG --> T["4 ferramentas<br/>só de leitura"]
    T --> DB
    A --> M["E-mail Brevo/SMTP<br/>(redefinir senha)"]
```

A chave da IA, a do banco e a do e-mail ficam só na API, em variáveis de
ambiente. O site nunca fala com o modelo: ele chama a API, que roda o agente.

## Como rodar

Precisa de Node.js 22 e de um PostgreSQL (o plano gratuito do
[Neon](https://neon.tech) serve).

```bash
git clone https://github.com/fabyolafc/RocaDireta.git
cd RocaDireta
npm install
cp .env.example .env      # preencha DATABASE_URL e JWT_SECRET
npm run db:generate
npx prisma migrate deploy
npm run dev:api           # http://localhost:3333
npm run dev:web           # http://localhost:5173 (em outro terminal)
```

A IA e o e-mail são opcionais: sem as chaves, o resto do site funciona. Para
testar **sem banco nenhum**, `npm run test:e2e` sobe tudo em memória e percorre o
site no Chrome. Detalhes na
[documentação técnica](docs/documentacao-tecnica.md#configuração-do-ambiente).

## Quanto custa

| Item | Hoje | Por mês |
|---|---|---:|
| Site (Vercel), API (Render), banco (Neon), e-mail (Brevo) | planos gratuitos | R$ 0 |
| Assistente com Gemini | plano gratuito, com limite de uso | R$ 0 |
| Assistente com Claude, se trocar o provedor | cerca de US$ 0,05 por pergunta (estimativa) | 1.000 perguntas ≈ US$ 50 |

O preço do plano gratuito é a espera: a API hiberna quando fica sem uso, e a
primeira visita pode levar até um minuto. Cada pergunta ao assistente registra no
log a duração e os tokens somados, para trocar a estimativa por medição.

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
  - textos de usuários chegam ao modelo só como dado, cortados e entre
    marcadores que o prompt manda não obedecer;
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
- **Provedor trocável:** em produção e nos evals do CI o modelo é o Gemini; o
  Claude pode substituí-lo por variável de ambiente, com o mesmo loop e as
  mesmas validações (se trocar, atualize a política de privacidade). As decisões estão no
  [ADR 0001](docs/adr/0001-agente-com-loop-manual-e-matching-deterministico.md).

## IA no processo de desenvolvimento

O projeto foi construído com **Claude Code** como par de programação, seguindo
uma metodologia que mantém a pessoa no controle e cada mudança verificável.

### Quem fez o quê

Projeto individual de **Fabyola Campos**:

- **Produto:** o problema (vindo da experiência dos meus pais), o escopo do MVP,
  as regras de negócio e os critérios de aceite em [`specs/`](specs/README.md).
- **Front-end, back-end e agente:** desenvolvidos por mim com o Claude Code como
  par de programação. Ele propõe e escreve código, testes e documentação a
  partir das minhas decisões.
- **Revisão:** cada mudança passa por mim e pelo CI e, desde a PR #12, também
  pelo agente revisor (Gemini), que comenta a PR e não edita nada.
- **Deploy e operação:** Vercel, Render e Neon.

### Como a IA é usada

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
  é um exercício à parte, feito para estudar o protocolo. Ele usa uma regra
  simplificada (distância em km informada por quem chama e nome igual) e **não**
  é a regra do produto, que pontua por cidade e UF em
  [`matching.ts`](apps/api/src/domain/matching.ts).
- **Decisões registradas** em ADRs ([`docs/adr/`](docs/adr)).

## Autora

Desenvolvido com 💚 por **Fabyola Campos**.

[LinkedIn](https://www.linkedin.com/in/fabyola-campos) ·
[GitHub](https://github.com/fabyolafc) ·
[Portfólio](https://fabyola.netlify.app/)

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

## Sobre o projeto

Pequenos produtores rurais têm dificuldade para vender direto a restaurantes,
mercados e famílias, e quem compra não sabe quem produz perto de si. O
RoçaDireta junta os dois lados por **dois caminhos de negócio**:

- **Oferta:** o produtor anuncia o que colheu, com fotos, preço, quantidade e
  forma de entrega. O comprador encontra, conversa e faz o pedido.
- **Demanda reversa:** o comprador publica o que precisa, com quantidade, prazo
  e preço máximo. Os produtores da região mandam ofertas e o comprador escolhe a
  melhor.

O objetivo é provar que pessoas conseguem fechar negócios reais e
recorrentes, e não só mostrar telas: do anúncio à conversa, do pedido à
entrega.

> Projeto de portfólio, com entrega e Demo Day em 17/12/2026.

## Telas

| Catálogo com filtros | Cadastro com foto e slogan | Celular |
|---|---|---|
| ![Catálogo](docs/images/catalogo.webp) | ![Cadastro](docs/images/cadastro.webp) | ![Versão para celular](docs/images/mobile.webp) |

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
  - em [`.agents/`](.agents), o subagente `revisor` revisa pull requests só
    com leitura;
  - ele usa a skill `revisao-regras-negocio`, que procura erros em dinheiro,
    matching, autorização e dados pessoais.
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
| Testes da API (Vitest + Supertest, sem banco) | 298 testes |
| Testes ponta a ponta (Playwright no Chrome) | 35 testes, ligados aos critérios de `specs/` |
| Evals do assistente (modelo real) | 7 casos |
| CI (GitHub Actions) | schema, tipos, lint, testes, build, evals e e2e em todo pull request |

Algumas decisões de segurança:
- senhas com `scrypt`;
- fotos conferidas pelo conteúdo real e gravadas sem metadados de GPS;
- link de redefinição de senha de uso único, com só o hash do token guardado;
- limite de tentativas no login e na troca de senha;
- recurso de outra pessoa responde 404, sem confirmar que ele existe.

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

## Autora

Desenvolvido com 💚 por **Fabyola Campos**.

[LinkedIn](https://www.linkedin.com/in/fabyola-campos) ·
[GitHub](https://github.com/fabyolafc) ·
[Portfólio](https://fabyola.netlify.app/)

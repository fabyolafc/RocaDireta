# ADR 0001 — Assistente com loop manual e matching determinístico

- **Status:** aceito
- **Data:** 2026-12-11
- **Implementação:** `apps/api/src/ai/`, `apps/api/src/domain/matching.ts` (commit `9c8c3c6`)

## Contexto

O RoçaDireta precisa de um assistente que ajude produtores a achar demandas e
compradores a achar produtos, e que explique se uma oferta combina com uma
demanda. Requisitos que pesaram na decisão:

1. **Do curso (eliminatórios ou obrigatórios):** integração com LLM, ferramentas
   próprias com schema, loop com `MAX_ITER`, saída estruturada, log de cada
   chamada de ferramenta, erro de ferramenta devolvido como dado, teste de
   prompt injection e evals no CI.
2. **Do produto (`CLAUDE.md` §4.10, §4.11 e §10):**
   - a IA só sugere, e ações comerciais exigem confirmação humana;
   - a chave fica só no backend;
   - a IA não inventa preço, disponibilidade ou distância;
   - a pontuação de compatibilidade é determinística, explicável e testada, com
     pesos 40/30/20/10;
   - a IA pode explicar a pontuação, mas não alterá-la.
3. **Do contexto:**
   - entrega em 17/12, com uma pessoa desenvolvendo;
   - não há coordenadas confiáveis, só cidade e UF declaradas;
   - o custo por pergunta precisa ser previsível.

## Decisão

### 1. Loop do agente escrito por nós, sobre a Messages API da Anthropic

O loop fica em `agent.ts`, em vez do Tool Runner do SDK ou do Managed Agents da
Anthropic. A cada pergunta:

1. Chamamos o modelo com o prompt versionado, as 4 ferramentas e o JSON Schema
   da resposta final.
2. Se o modelo pede ferramentas, executamos todas, registramos cada chamada em
   log e devolvemos os resultados numa única mensagem. Erros voltam como
   `tool_result` com `is_error`.
3. Repetimos até a resposta final ou até `MAX_ITER = 6`.
4. Recusa (`refusal`) e saída cortada (`max_tokens`) encerram sem executar
   nenhuma ferramenta.

O provedor fica atrás de uma porta mínima (`LlmClient` em `llm.ts`). Assim os
testes usam um LLM roteirizado, sem rede, e trocar de provedor afeta um único
arquivo.

### 2. As ferramentas são só de leitura e passam pelos serviços da API

Elas usam os mesmos serviços das rotas, com o usuário do token. Visibilidade e
autorização, portanto, não são reimplementadas. Nenhuma ferramenta escreve.

A defesa contra prompt injection é estrutural e não depende de o modelo
"obedecer":

- nada que o modelo faça altera dados;
- o produtor é sempre o usuário logado;
- textos de usuários chegam só dentro de `tool_result`, cortados em 300 caracteres;
- itens com IDs que nenhuma ferramenta mostrou são descartados;
- contatos nunca passam pelas ferramentas.

### 3. A pontuação é uma função pura, e o modelo apenas a explica

`scoreMatch()` calcula a pontuação de 0 a 100 por regra fixa:

| Critério | Pontos | Regra |
|---|---|---|
| Produto | 40 | Nome normalizado igual ao pedido |
| Produto | 15 | Mesma categoria, produto diferente |
| Proximidade | 30 | Mesma cidade e UF declaradas |
| Proximidade | 15 | Mesma UF, cidade diferente |
| Quantidade | até 20 | Proporcional ao que o estoque cobre, só com a mesma unidade |
| Preço | 10 | Preço no limite do comprador; demanda sem preço máximo não pontua |

O modelo só recebe o resultado pela ferramenta `calcular_compatibilidade`.

### 4. Saída estruturada validada duas vezes

O modelo responde no JSON Schema pedido (structured outputs), e o servidor
valida de novo com Zod. Se a validação falhar, a resposta é
`SAIDA_INVALIDA`, com uma mensagem genérica.

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| **Managed Agents** (a Anthropic hospeda o loop e o sandbox) | Menos código, mas o loop deixaria de ser nosso: não controlaríamos `MAX_ITER`, o formato dos logs nem o erro como dado, que o curso pede explicitamente. Além disso, é beta, cobra tempo de sessão e guarda o histórico das sessões. As ferramentas precisam acessar nossos serviços, não um sandbox. |
| **Tool Runner do SDK** | Escreve o loop por nós, mas é beta e esconde exatamente os pontos que precisamos mostrar e testar. Com um loop de cerca de 60 linhas, o ganho não compensa a dependência. |
| **Deixar o modelo pontuar a compatibilidade** | Contraria o `CLAUDE.md`. A pontuação mudaria entre execuções e não seria testável nem explicável. |
| **Matching por distância em km** | Exigiria coordenadas que não temos. Inventá-las ou estimá-las pela cidade violaria a regra de não inventar distância. |
| **Similaridade textual ou embeddings para "mesmo produto"** | O `CLAUDE.md` proíbe considerar produtos compatíveis só por similaridade textual sem regra explícita. A regra atual (nome igual, ou o nome pedido seguido de uma variedade) é explícita e testada. |
| **Ferramenta que cria a oferta, com confirmação depois** | Abriria caminho para a IA executar ação comercial. As ações ficam nas telas, onde a pessoa confirma. |

## Consequências

**Positivas**

- Cada requisito do curso corresponde a um trecho de código e a um teste.
  Mutações nas defesas (sem filtro de IDs, sem teto de iterações, erro de
  ferramenta propagado) derrubam testes.
- Sem chave configurada, o assistente desliga (503) e o resto do app segue
  funcionando.
- O custo é limitado: no máximo 6 chamadas por pergunta e 8 perguntas por
  minuto por usuário, com o esforço `low` como padrão.

**Negativas e riscos**

- Mantemos o loop nós mesmos. Recursos novos da API (streaming, compactação de
  contexto, threads) teriam de ser integrados à mão.
- A proximidade por cidade e UF é grosseira: duas cidades vizinhas em estados
  diferentes valem 0 pontos.
- A regra de "mesmo produto" não reconhece sinônimos. Por exemplo, "aipim"
  contra "mandioca" vale só os pontos de categoria.
- O assistente responde uma pergunta por vez, sem memória entre perguntas.
- Os evals usam o modelo real. Custam tokens e podem oscilar entre execuções;
  a correção é por regras determinísticas e não há LLM juiz.

## Quando revisar

- Quando houver coordenadas consentidas: trocar a proximidade por faixas de
  distância.
- Quando houver dados de uso real: recalibrar os pesos 40/30/20/10.
- Se o assistente passar a executar ações: exigir uma nova ADR, com o fluxo de
  confirmação humana.

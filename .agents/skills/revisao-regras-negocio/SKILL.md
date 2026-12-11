---
name: revisao-regras-negocio
description: Revisa diffs e pull requests do RoçaDireta procurando o que lint, typecheck e testes não pegam — regras de dinheiro e matching do CLAUDE.md, autorização e exposição de dados pessoais, e testes que não conferem o cenário que prometem. Use quando o pedido for revisar uma PR, um diff ou uma branch do RoçaDireta antes do merge.
---

# Revisão de regras de negócio — RoçaDireta

Esta skill diz **o que olhar** numa mudança do RoçaDireta e **como devolver** os
achados. Ela vem depois dos sensores computacionais (lint, typecheck, build,
testes): não repita o que eles já verificam (formatação, tipo errado, import
não usado). Foque no que só quem conhece as regras do produto percebe.

Fonte das regras: `CLAUDE.md` da raiz (seções 4, 6, 8, 9, 10 e 11). Leia as
seções pertinentes antes de revisar e cite a seção no achado.

## Como obter o que revisar

1. PR no GitHub: `gh pr diff <número>` e `gh pr view <número>`.
2. Branch local: `git diff main...HEAD` e `git log main..HEAD --oneline`.
3. Leia o arquivo inteiro de cada arquivo tocado, não só o trecho do diff: a
   regra quebrada costuma estar na função ao lado.
4. Se o diff mexe numa função, procure quem a usa (`Grep`) e os testes dela.

## O que olhar (as 3 listas da revisão)

### 1. Dinheiro, quantidades e matching (CLAUDE.md §6, §9, §10)

- Valor monetário ou quantidade persistida como `Float`/`number` em vez de
  `Decimal` com precisão e escala definidas.
- Total, preço, status, papel ou dono vindo do cliente e usado sem recálculo ou
  validação no servidor.
- Matching que **inventa** informação: pontua distância sem coordenada ou
  distância confiável, trata preço ausente como "dentro do limite", considera
  produtos compatíveis só por semelhança de texto sem regra explícita.
- Pesos do matching diferentes de 40/30/20/10 sem justificativa documentada, ou
  pontuação máxima diferente de 100.
- Resultado incerto apresentado como certo (CLAUDE.md §9.18): o sistema deve
  dizer que não conseguiu confirmar, não fingir que confirmou.

### 2. Autorização e dados pessoais (CLAUDE.md §8, §9)

- Rota que lê/altera recurso por `:id` sem conferir se o usuário logado é dono
  ou participante (IDOR/BOLA).
- Papel (`PRODUCER`, `BUYER`, `ADMIN`) verificado só no frontend ou lido do corpo
  da requisição.
- Resposta, log ou mensagem de erro expondo e-mail, telefone, coordenadas
  exatas, `passwordHash`, token, stack trace ou conteúdo de `.env`.
- Saída de IA usada sem validação por schema, ou IA executando ação comercial
  (publicar, ofertar, aceitar pedido) sem confirmação humana (CLAUDE.md §4.10).

### 3. Fronteiras e testes que conferem o cenário (CLAUDE.md §11)

- Regra de negócio dentro de rota Express, componente React ou handler de MCP,
  em vez de service/função pura.
- Validação de entrada ausente no servidor (sem Zod) ou schema mais frouxo que a
  regra.
- Teste cujo nome promete um cenário que o corpo não confere: por exemplo, "deve
  rejeitar X" que só checa `elegivel` e não o motivo, ou que checa a pontuação
  total e não o critério que deveria ter mudado.
- Regra crítica nova (cálculo, transição de status, matching, autorização) sem
  teste do cenário negativo.
- Identificadores de código fora do padrão do projeto: código novo em inglês,
  textos da interface em pt-BR (CLAUDE.md §1.15). Se o módulo já existe em
  português (ex.: `meu-mcp-server`), siga o padrão local e só registre como
  dúvida.

### 4. Profundidade: o que uma pessoa sênior também apontaria

Depois das 3 listas acima, revise o código e a documentação tocados procurando:

- caso de borda sem tratamento (lista vazia, valor zero, texto muito longo,
  campo opcional ausente);
- cenário negativo sem teste;
- mensagem de erro ou texto da interface confuso para quem usa;
- nome de função, variável ou arquivo que não diz o que faz;
- duplicação que vai divergir com o tempo;
- comentário, README ou documentação desatualizados em relação ao código;
- número ou afirmação no README sem fonte.

Registre como **SUGESTÃO**, cada uma com `arquivo:linha`, o trecho citado e a
mudança proposta. Traga **no máximo 5 sugestões** desta lista, das mais úteis
para as menos úteis, e só as que tiverem evidência no código. Elogio não é
achado. Se nada puder ser melhorado, escreva "Sem achados".

## Como classificar cada achado

| Classe | Quando usar |
|---|---|
| **BLOQUEIA** | Quebra regra do CLAUDE.md, expõe dado pessoal/segredo, permite acesso indevido, inventa informação de negócio ou deixa uma regra crítica sem teste. A PR não deveria entrar assim. |
| **SUGESTÃO** | Melhora clareza, teste ou manutenção, mas a PR pode entrar sem ela. |
| **DÚVIDA** | Você não tem evidência suficiente ou a regra é ambígua. Diga o que precisaria ser confirmado e com quem. |

Não promova preferência pessoal a BLOQUEIA. Não invente arquivo, linha ou
comportamento: se não viu no código, não é achado.

## Formato da saída

Devolva **apenas** Markdown pronto para ser postado como comentário na PR:

```markdown
## Revisão do agente `revisor` — PR #<número>

**Escopo:** <arquivos/commits examinados> · **Skill:** revisao-regras-negocio

### Achados

#### 1. [BLOQUEIA] `caminho/arquivo.ext:linha` — título curto
- **Problema:** o que está errado, citando o trecho.
- **Por que importa:** regra violada (CLAUDE.md §x) e impacto para usuário/negócio.
- **Sugestão:** correção mínima.

#### 2. [SUGESTÃO] `caminho/arquivo.ext:linha` — título curto
...

### O que não verifiquei
- <itens fora do alcance: não rodei testes, não vi o banco, etc.>

**Resumo:** N achados (x BLOQUEIA, y SUGESTÃO, z DÚVIDA).
```

Ordene do mais grave para o menos grave. Numere os achados para que a pessoa
possa responder "aceito 1 e 3, rejeito 2". Se não houver achados, escreva
"Sem achados" e liste o que foi examinado.

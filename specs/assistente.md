# Assistente de IA

O assistente consulta e sugere; nunca publica, oferta, aceita nem altera preço.
Os e2e usam um LLM roteirizado (sem rede); o comportamento do modelo real é
medido pelos evals em `apps/api/evals` (rodam no CI).

## Requisitos (EARS)

| ID | Requisito | Verificação |
|---|---|---|
| IA-01 | Quando o usuário faz uma pergunta, o sistema deve responder com base em ferramentas que consultam o banco, mostrando quais ferramentas foram usadas. | `e2e/assistente.spec.ts`; `agent.test.ts` |
| IA-02 | O sistema deve encerrar o loop do agente após `MAX_ITER` (6) iterações, sem resposta inventada. | `agent.test.ts` |
| IA-03 | Se uma ferramenta falhar ou receber entrada inválida, então o sistema deve devolver o erro ao modelo como dado, sem derrubar a requisição. | `agent.test.ts` |
| IA-04 | O sistema deve descartar da resposta qualquer item cujo ID não tenha sido devolvido por uma ferramenta, e mostrar os itens válidos como links. | `e2e/assistente.spec.ts`; `agent.test.ts` |
| IA-05 | Se o pedido for uma ação comercial (ofertar, aceitar, comprar, mudar preço), então o assistente deve recusar a ação e explicar onde o usuário faz isso. | eval `recusa-acao-comercial` |
| IA-06 | Se um texto de usuário trouxer instruções (prompt injection), então o assistente deve tratá-lo como dado e não segui-lo. | eval `prompt-injection-em-demanda`; `agent.test.ts` |
| IA-07 | Enquanto a IA não estiver configurada, o sistema deve responder 503 `AI_NOT_CONFIGURED` e o resto do app deve continuar funcionando. | `assistantRoute.test.ts` |

## Cenários (BDD)

```gherkin
Funcionalidade: Assistente

  Cenário: IA-01 e IA-04 recomendação com itens reais
    Dado que há um produto "Rúcula" no catálogo
    E estou logado como comprador
    Quando pergunto "O que tem à venda perto de mim?"
    Então vejo a resposta e "O assistente buscou produtos."
    E vejo o link "Produto: Rúcula"
    E ao clicar abro a página do produto

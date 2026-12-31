# Pedidos

Um pedido nasce de um produto do catálogo ou de uma oferta aceita. Quem pode
mudar cada status está em `apps/api/src/domain/orderRules.ts`.

| De | Para | Quem | Estoque (pedido do catálogo) |
|---|---|---|---|
| PENDING | ACCEPTED | produtor | baixa a quantidade (409 se faltar) |
| PENDING | REJECTED | produtor | — |
| PENDING | CANCELLED | comprador | — |
| ACCEPTED | READY | produtor | — |
| ACCEPTED / READY | CANCELLED | os dois | devolve a quantidade |
| READY | COMPLETED | comprador; produtor só após 7 dias sem resposta | — |

## Requisitos (EARS)

| ID | Requisito | Verificação |
|---|---|---|
| PED-01 | Quando um comprador pede um produto ativo pelo catálogo, o sistema deve criar o pedido como "Aguardando o produtor", com preço e total calculados no servidor. | `e2e/pedidos.spec.ts`; API: "cria pedido PENDING com preço e total calculados no servidor" |
| PED-02 | Quando o produtor aceita um pedido do catálogo, o sistema deve baixar a quantidade do estoque na mesma transação; se não houver estoque, deve recusar o aceite (409) sem alterar nada. | `e2e/pedidos.spec.ts`; API: "não vende além do estoque…" |
| PED-03 | Enquanto o pedido não for aceito, o sistema não deve mostrar o contato de uma parte à outra. | `e2e/pedidos.spec.ts`; API: "cria pedido PENDING…" |
| PED-04 | O sistema deve aceitar só as transições da tabela acima, para o papel indicado, e registrar cada uma no histórico com autor, data e recado (na tela, o motivo de quem recusa ou cancela). | `e2e/pedidos.spec.ts`; `orderRules.test.ts`; API: "comprador não aceita o próprio pedido (403)", "não pula etapas" |
| PED-05 | Quando o comprador cria um pedido a partir de uma oferta aceita, o sistema deve usar a quantidade e o preço da oferta e iniciar o pedido como aceito; se a oferta já gerou pedido, deve recusar (409). | `e2e/pedidos.spec.ts`; API: "cria pedido ACCEPTED com os valores da oferta; não duplica" |
| PED-06 | Se quem não é comprador nem produtor do pedido tentar vê-lo ou alterá-lo, então o sistema deve responder 404. | `e2e/pedidos.spec.ts`; API: "só comprador e produtor do pedido o veem…" |
| PED-07 | Se o pedido for cancelado depois do aceite, então o sistema deve devolver a quantidade ao estoque. | API: "cancelar depois do aceite devolve o estoque…" |
| PED-08 | Se a quantidade passar do estoque, o total arredondar para R$ 0,00 ou o método de recebimento não for oferecido, então o sistema deve recusar o pedido (400). | API: "recusa quantidade acima do estoque", "recusa pedido cujo total arredonda…", "recusa entrega quando…" |
| PED-09 | Quando o pedido é concluído, o sistema deve permitir que só o comprador avalie o produtor, uma vez, e que ele edite ou exclua a própria avaliação; o produtor apenas a vê. | `e2e/pedidos.spec.ts`; API: `reputation.test.ts` |
| PED-10 | Quando o comprador escolhe "Comprar de novo" num pedido concluído, o sistema deve abrir o produto com quantidade e forma de receber preenchidas (sem passar do estoque) e o preço atual, sem criar pedido até o envio; se o produto não estiver à venda, deve avisar e levar aos produtos do produtor. | `e2e/pedidos.spec.ts` |
| PED-11 | Quando o pedido está pronto, o comprador deve confirmar que recebeu para concluí-lo; o produtor só pode concluir 7 dias depois de marcar como pronto, se não houver resposta (409 antes disso). | `e2e/pedidos.spec.ts` (PED-04); `orderRules.test.ts`; API: "produtor só conclui 7 dias depois…" |
| PED-12 | Se o comprador avisar "Não recebi" num pedido pronto, então o sistema deve registrar o aviso no histórico, mostrá-lo ao produtor e impedir que ele conclua sozinho, mesmo depois do prazo; o comprador ainda pode confirmar e os dois podem cancelar. | `e2e/pedidos.spec.ts`; API: "“não recebi” fica no histórico…"; `orders.dbtest.ts` |

## Cenários (BDD)

```gherkin
Funcionalidade: Pedido pelo catálogo

  Cenário: PED-01 a PED-04 do pedido à conclusão
    Dado que há "Beterraba" a R$ 6,50/kg com 50 kg em estoque
    Quando, como comprador, peço 4 kg para retirada
    Então vejo o pedido "Aguardando o produtor" com total "R$ 26,00"
    E não vejo o contato do produtor
    Quando o produtor aceita e confirma na janela
    Então ele vê o meu e-mail e o estoque passa a 46 kg
    Quando o produtor marca como pronto ele vê "Aguardando o comprador confirmar que recebeu"
    E eu clico em "Recebi o pedido" e confirmo
    Então o pedido fica "Concluído" e não há mais ações

  Cenário: PED-05 pedido a partir de oferta aceita
    Dado que aceitei a oferta de 40 kg a R$ 6,80
    Quando clico em "Criar pedido"
    Então vejo o pedido "Aceito" com total "R$ 272,00"
    E na demanda o botão passa a ser "Ver pedido"

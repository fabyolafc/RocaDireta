# Chat do pedido

Cada pedido tem uma conversa entre o comprador e o produtor. No MVP a tela
consulta novas mensagens a cada 4 s (polling), só com a aba visível; WebSocket
fica para quando houver necessidade comprovada.

## Requisitos (EARS)

| ID | Requisito | Verificação |
|---|---|---|
| CHAT-01 | Quando uma das partes envia uma mensagem de texto no pedido, o sistema deve guardá-la e mostrá-la às duas partes, indicando quem enviou. | `e2e/chat.spec.ts`; API: "as duas partes conversam…" |
| CHAT-02 | Enquanto a página do pedido estiver aberta e visível, o sistema deve buscar novas mensagens a cada 4 s, sem recarregar a página. | `e2e/chat.spec.ts` |
| CHAT-03 | Quando o destinatário abre a conversa, o sistema deve marcar como lidas as mensagens que ele recebeu; até lá, deve contá-las como não lidas no menu e na lista de pedidos. | `e2e/chat.spec.ts`; API: "indicador de leitura…", "lista de pedidos mostra quantas mensagens não lidas…" |
| CHAT-04 | Enquanto o pedido estiver recusado ou cancelado, o sistema deve manter a conversa só para leitura e recusar novas mensagens (409). | `e2e/chat.spec.ts`; API: "pedido cancelado ou recusado…" |
| CHAT-05 | Se quem não é parte do pedido tentar ler ou enviar mensagens, então o sistema deve responder 404. | `e2e/chat.spec.ts`; API: "quem não é parte do pedido não lê nem envia (404)" |
| CHAT-06 | Se a mensagem estiver vazia, passar de 2.000 caracteres ou trouxer campos extras (como o autor), então o sistema deve recusá-la (400); o autor vem sempre do token. | API: "recusa mensagem…", "recusa campos extras como senderId" |
| CHAT-07 | O sistema deve tratar a mensagem como texto puro (nunca HTML) e remover caracteres de controle. | API: "guarda HTML como texto puro…" |
| CHAT-08 | Se um usuário enviar mais de 30 mensagens em um minuto, então o sistema deve recusar as seguintes (429). | API: "limita o envio a 30 mensagens por minuto…" |
| CHAT-09 | O sistema deve permitir que só o autor edite ou exclua a própria mensagem, no pedido e na conversa sobre produto, enquanto a conversa aceitar mensagens; a editada fica marcada e a excluída vira "Mensagem apagada" para os dois, sem guardar o texto. | `e2e/chat.spec.ts`; API: `messages.test.ts`, `conversations.test.ts` |

## Cenários (BDD)

```gherkin
Funcionalidade: Conversa no pedido

  Cenário: CHAT-01 a CHAT-03 comprador e produtor combinam a retirada
    Dado que fiz um pedido de couve
    Quando escrevo "Bom dia! Posso retirar sábado de manhã?" e aperto Enter
    Então a mensagem aparece como "Enviada"
    E o produtor vê "1 mensagens não lidas" no menu e "1 mensagem nova" no pedido
    Quando o produtor abre o pedido e responde "Pode sim, das 8h às 12h."
    Então a resposta aparece para mim sem recarregar
    E a minha mensagem passa a "Lida"

  Cenário: CHAT-04 pedido cancelado
    Dado que mandei uma mensagem no pedido
    Quando cancelo o pedido
    Então vejo a conversa, mas não posso mais escrever

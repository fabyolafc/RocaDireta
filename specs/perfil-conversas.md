# Perfil, cidades e conversa antes do pedido

## Requisitos (EARS)

| ID | Requisito | Verificação |
|---|---|---|
| CID-01 | O sistema deve oferecer, no cadastro, na edição da conta e no filtro do catálogo, só as cidades da UF escolhida (lista do IBGE), e recusar no servidor cidade que não seja da UF, gravando o nome oficial. | `e2e/autenticacao.spec.ts`, `e2e/perfil.spec.ts`; API: `profileAndCities.test.ts` |
| CAT-CIDADE | Quando o visitante escolhe UF e cidade no catálogo, o sistema deve mostrar só produtos de produtores daquela cidade, sem diferenciar acento. | `e2e/perfil.spec.ts`; API: `profileAndCities.test.ts` |
| PERF-01 | O sistema deve permitir que o usuário edite nome, telefone e cidade/UF, e o produtor também os dados da propriedade; e-mail, senha e tipo de conta não mudam por aqui, e comprador não ganha dados de propriedade. | `e2e/perfil.spec.ts`; API: `profileAndCities.test.ts` |
| PERF-02 | A página do produto deve mostrar quem vende com o mínimo público: primeiro nome, propriedade, tipo de produção, apresentação, cidade/UF e desde quando está na plataforma — nunca o nome completo, e-mail ou telefone. | `e2e/perfil.spec.ts`; API: `profileAndCities.test.ts` |
| PERF-03 | O sistema deve permitir uma foto de perfil opcional, no cadastro e em "Minha conta" (trocar e remover), aceitando só JPEG, PNG ou WebP de até 2 MB conferidos pelo conteúdo e guardando a foto sem metadados (como o GPS). | `e2e/fotoPerfil.spec.ts`; API: `avatar.test.ts` |
| PERF-04 | O produtor deve poder informar um slogan de até 80 caracteres, no cadastro e na edição, e a página do produto deve mostrar a foto e o slogan de quem vende; o cartão do produto no catálogo mostra a foto e o primeiro nome do vendedor. | `e2e/fotoPerfil.spec.ts`; API: `avatar.test.ts` |
| CONV-01 | Quando um comprador logado clica em "Converse com o vendedor" num produto ativo, o sistema deve abrir (ou retomar) uma conversa única daquele comprador sobre aquele produto, sem criar pedido. | `e2e/conversas.spec.ts`; API: `conversations.test.ts` |
| CONV-02 | O produtor deve ver as conversas recebidas, com aviso de mensagens não lidas no menu, e responder; só as duas partes leem ou enviam (404 para os demais). | `e2e/conversas.spec.ts`; API: `conversations.test.ts` |
| CONV-03 | Se o visitante não estiver logado, então o sistema deve convidá-lo a entrar como comprador em vez de mostrar o botão. Produtor não abre conversa (403). | `e2e/conversas.spec.ts`; API: `conversations.test.ts` |
| CONV-04 | O limite de 30 mensagens por minuto por usuário deve valer somando o chat do pedido e as conversas sobre produto. | API: `conversations.test.ts` |
| PRIV-01 | Em "Minha conta", o sistema deve permitir baixar uma cópia dos próprios dados em PDF legível, com o logo do RoçaDireta, a foto da pessoa e rótulos em português (conta, perfil, anúncios, demandas, ofertas, pedidos, mensagens enviadas, avaliações e favoritos), sem a senha e sem dados de contato de outras pessoas. | `e2e/privacidade.spec.ts`; API: `accountDeletion.test.ts` |
| PRIV-02 | Quando a pessoa confirma a exclusão da conta com a senha, o sistema deve apagar ou anonimizar os dados pessoais, tirar os anúncios do ar, cancelar demandas abertas, retirar ofertas pendentes, encerrar a sessão (o token deixa de valer) e manter os pedidos antigos para a outra parte com "Conta excluída" e sem contato. Se houver pedido em andamento, então o sistema deve recusar a exclusão. | `e2e/privacidade.spec.ts`; API: `accountDeletion.test.ts` |

## Cenários (BDD)

```gherkin
Funcionalidade: Dúvida antes do pedido

  Cenário: CONV-01 e CONV-02 comprador pergunta e produtor responde
    Dado um produto ativo do "Sítio Dúvida"
    E que entrei como comprador
    Quando abro o produto e clico em "Converse com o vendedor"
    E envio "O mel é de qual florada?"
    Então o produtor vê "Conversas" com 1 mensagem não lida
    Quando ele abre a conversa e responde "Florada de eucalipto."
    Então eu vejo a resposta na conversa
    E nenhum pedido foi criado

  Cenário: CONV-03 visitante
    Dado que não estou logado
    Quando abro um produto
    Então não vejo o botão "Converse com o vendedor"
    E vejo o convite para entrar como comprador

Funcionalidade: Conta e localização

  Cenário: PERF-01 editar dados
    Dado que entrei como comprador
    Quando abro "Minha conta", clico em "Editar dados"
    E troco nome, telefone, UF "SP" e cidade "Campinas"
    Então vejo "Dados atualizados." e os dados novos

  Cenário: CAT-CIDADE filtrar por cidade
    Dado um produto de produtor de Betim–MG
    Quando escolho UF "MG" e cidade "Betim" no catálogo
    Então vejo o produto
    Quando troco a cidade para "Contagem"
    Então não vejo mais o produto
```

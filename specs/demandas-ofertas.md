# Demandas e ofertas

## Requisitos (EARS)

| ID | Requisito | Verificação |
|---|---|---|
| DEM-01 | Quando um comprador publica uma demanda válida (produto, quantidade, unidade, prazo, cidade e UF), o sistema deve abri-la e mostrá-la sem ofertas. | `e2e/demandas.spec.ts` |
| DEM-02 | Se o prazo da demanda estiver no passado, então o sistema deve recusá-la. | API: "recusa data limite no passado" |
| DEM-03 | Enquanto a demanda não tiver preço máximo, o sistema deve tratá-la como "sem limite informado", nunca como "dentro do limite". | API: "aceita demanda sem preço máximo"; `matching.test.ts` |
| OFR-01 | Quando um produtor envia uma oferta (quantidade, preço e mensagem) a uma demanda aberta, o sistema deve registrá-la como "Aguardando resposta". | `e2e/demandas.spec.ts` |
| OFR-02 | Se a demanda estiver encerrada, ou o produtor já tiver ofertado nela, então o sistema deve recusar a nova oferta (409). | API: "recusa segunda oferta do mesmo produtor (409)", "demanda encerrada não pode ser reaberta, editada ou cancelada (409)" |
| OFR-03 | O sistema deve mostrar ao comprador todas as ofertas da demanda dele, e a cada produtor apenas a própria. | `e2e/demandas.spec.ts`; API: "produtor oferta; outro produtor não vê a oferta; o comprador vê todas" |
| OFR-04 | Quando o comprador aceita uma oferta, o sistema deve, numa única transação, marcá-la como aceita, recusar as demais e encerrar a demanda. | `e2e/demandas.spec.ts`; API: "aceite fecha a demanda, recusa as outras…" |
| OFR-05 | Quando uma oferta é aceita, o sistema deve liberar o contato só entre o comprador e o produtor escolhido. | `e2e/demandas.spec.ts` |
| OFR-06 | Enquanto a oferta não for aceita, o sistema não deve mostrar ao produtor o nome nem o contato do comprador. | `e2e/demandas.spec.ts` |
| OFR-07 | Se a oferta foi editada depois que o comprador a viu, então o sistema deve recusar o aceite (409), para ele não aceitar valores que não viu. | API: "recusa aceite se a oferta foi editada…" |
| OFR-08 | Se quem não é parte da demanda tentar ver ou alterar uma oferta, então o sistema deve responder 404. | API: "quem não é parte recebe 404" |
| DEM-04 | O sistema deve gravar a cidade de entrega com o nome oficial (IBGE) da UF escolhida, recusar cidade de outra UF e encontrar a demanda pela cidade com ou sem acento. | `e2e/demandas.spec.ts`; API: "grava o nome oficial da cidade"; `test/db/demands.dbtest.ts` |

## Cenários (BDD)

```gherkin
Funcionalidade: Demanda reversa

  Cenário: DEM-01 comprador publica o que precisa
    Dado que sou comprador e estou logado
    Quando publico "Mandioca", 25 kg, para daqui a 7 dias, em Belo Horizonte-MG
    Então vejo a página da demanda
    E vejo "Nenhuma oferta ainda."

  Cenário: OFR-01 e OFR-06 produtor oferta sem ver o comprador
    Dado que há uma demanda aberta do "Restaurante Sigiloso"
    Quando, como produtor, envio 40 kg a R$ 6,80
    Então vejo "Sua oferta" com "Aguardando resposta"
    E não vejo o nome nem o e-mail do restaurante

  Cenário: OFR-03 a OFR-05 comprador escolhe uma oferta
    Dado que minha demanda recebeu ofertas do "Sítio Escolhido" e do "Sítio Preterido"
    Quando vejo "Ofertas recebidas (2)" e aceito a do "Sítio Escolhido"
    Então ela aparece como "Aceita" e a outra como "Não escolhida"
    E a demanda fica "Encerrada"
    E vejo o e-mail do produtor escolhido, mas não o do outro
    E o produtor escolhido vê o meu e-mail em "Minhas ofertas"
    E o produtor preterido não vê

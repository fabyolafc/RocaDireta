# Produtos e catálogo

## Requisitos (EARS)

| ID | Requisito | Verificação |
|---|---|---|
| PRD-01 | Quando um produtor publica um produto válido, o sistema deve exibi-lo no catálogo público com preço em BRL e quantidade disponível. | `e2e/produtos.spec.ts` |
| PRD-02 | Enquanto um produto estiver desativado ou sem estoque, o sistema não deve exibi-lo no catálogo nem na busca pública. | `e2e/produtos.spec.ts`; API: "mostra ativos com estoque e esconde inativos e esgotados" |
| PRD-03 | Se um produtor tentar editar ou desativar produto de outro, então o sistema deve responder 404, sem revelar que o produto existe. | API: "outro produtor recebe 404 ao editar ou desativar" |
| PRD-04 | O sistema deve definir o dono do produto pelo token, recusando `producerId` enviado no corpo. | API: "recusa campo producerId no corpo" |
| PRD-05 | Quando o produtor pede para excluir um produto, o sistema deve desativá-lo em vez de apagar, preservando o histórico. | API: "DELETE desativa em vez de apagar" |
| PRD-06 | No celular, o cartão do produto deve caber na tela inteiro, com preço e selo visíveis, mesmo com nome de propriedade comprido. | `e2e/produtos.spec.ts` |

## Cenários (BDD)

```gherkin
Funcionalidade: Catálogo público

  Cenário: PRD-01 produto publicado aparece para visitantes
    Dado que sou produtor e estou logado
    Quando publico "Abobrinha" a R$ 4,90 por kg
    Então um visitante sem login encontra "Abobrinha" em "Produtos"
    E vê o preço "R$ 4,90"

  Cenário: PRD-02 produto desativado some
    Dado que tenho um produto publicado
    Quando clico em "Desativar" em "Meus produtos"
    Então o botão muda para "Reativar"
    E um visitante não encontra mais o produto no catálogo

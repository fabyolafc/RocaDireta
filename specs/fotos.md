# Fotos dos produtos

As fotos ficam no próprio Postgres (tabela `ProductImage`), sem serviço
externo de armazenamento. Cada produto tem até 5 fotos de até 2 MB, em JPEG,
PNG ou WebP. A primeira é a capa no catálogo.

## Requisitos (EARS)

| ID | Requisito | Verificação |
|---|---|---|
| FOTO-01 | O formulário de cadastro deve ter um campo de fotos: o produtor escolhe até 5, vê as prévias (a primeira marcada como capa) e, ao publicar, o sistema envia as fotos e abre a página do produto. Se alguma foto falhar, o produto continua publicado e o sistema leva à edição avisando quantas faltaram. Na edição, o produtor também adiciona e remove fotos. | `e2e/fotos.spec.ts`, `e2e/produtos.spec.ts`; API: "produtor envia foto; ela aparece no produto…" |
| FOTO-02 | O sistema deve exibir a capa no catálogo público e todas as fotos na página do produto, com miniaturas para trocar a foto grande (sem depender de hover). | `e2e/fotos.spec.ts` |
| FOTO-03 | O sistema deve remover os metadados das fotos (EXIF, XMP, textos), como a localização GPS gravada pela câmera, antes de gravá-las. | `e2e/fotos.spec.ts`; API: "…servida sem metadados"; `imageFiles.test.ts` |
| FOTO-04 | Quando o produtor remove uma foto, o sistema deve apagá-la e deixar de servir o arquivo (404). | `e2e/fotos.spec.ts`; API: "remove foto: só o dono, só do próprio produto" |
| FOTO-05 | Se o arquivo não for JPEG, PNG ou WebP pelo conteúdo (não pelo nome nem pelo Content-Type), ou estiver corrompido, então o sistema deve recusá-lo (400) sem gravar nada. SVG é sempre recusado. | `e2e/fotos.spec.ts`; API: "recusa SVG…", "recusa texto disfarçado de JPEG…", "o tipo vem dos bytes…" |
| FOTO-06 | Se quem envia ou remove não for o dono do produto, então o sistema deve responder 404 (outro produtor), 403 (comprador) ou 401 (sem login). | `e2e/fotos.spec.ts`; API: "só o dono envia…" |
| FOTO-07 | Se a foto passar de 2 MB, então o sistema deve recusá-la (413); se o produto já tiver 5 fotos, deve recusar a sexta (409), também com envios simultâneos. | API: "recusa foto maior que 2 MB", "limite de 5 fotos por produto" |

## Como funciona

- **No navegador:** a foto é girada conforme a câmera, reduzida para no máximo
  1600 px e regravada em JPEG. Fotos de celular (3 a 8 MB) ficam abaixo de 2 MB.
- **Na API:** o tipo é detectado pelos primeiros bytes. Os blocos de metadados
  são removidos (JPEG: APP1/APP13/COM; PNG: eXIf/tEXt/zTXt/iTXt/tIME; WebP:
  EXIF/XMP), e o limite de 5 fotos é checado com a linha do produto travada.
- **Entrega:** `GET /images/:id` é público, porque a tag `<img>` não envia o
  token. O id é um UUID aleatório que só aparece para quem pode ver o produto.
  O arquivo é imutável, com cache de 1 ano, e vai com `nosniff` e
  `Content-Security-Policy: default-src 'none'`.

## Cenários (BDD)

```gherkin
Funcionalidade: Fotos do produto

  Cenário: FOTO-01 foto no cadastro
    Dado que estou cadastrando "Abobrinha"
    Quando escolho uma foto em "Adicionar foto" e toco em "Publicar produto"
    Então vejo a página do produto já com a foto

  Cenário: FOTO-01 a FOTO-03 produtor mostra a berinjela
    Dado que publiquei "Berinjela"
    Quando envio duas fotos na edição do produto
    Então vejo as duas, e a primeira marcada como "Capa"
    E um visitante vê a capa no catálogo e troca de foto pelas miniaturas
    E o arquivo servido não tem a localização gravada pela câmera

  Cenário: FOTO-05 arquivo errado
    Quando escolho um arquivo de texto com nome "nota.jpg"
    Então vejo "Não foi possível abrir esta foto. Tente outra."
    E nenhuma foto é adicionada
```

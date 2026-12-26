# Navegação e página inicial

## Requisitos (EARS)

| ID | Requisito | Verificação |
|---|---|---|
| NAV-01 | Em telas estreitas (celular), o sistema deve agrupar os links em um menu aberto por um botão "Menu" com `aria-expanded`, que fecha com Esc e ao trocar de página. | `e2e/navegacao.spec.ts` |
| NAV-02 | O sistema deve mostrar no menu só os atalhos do papel do usuário (comprador: "Minhas demandas"; produtor: "Meus produtos", "Demandas", "Minhas ofertas"). Esconder links não substitui a autorização, que continua no servidor. | `e2e/navegacao.spec.ts` |
| NAV-03 | A página inicial deve mostrar os produtos mais recentes do catálogo real (sem dados inventados), e a busca dela deve levar ao catálogo já filtrado. | `e2e/navegacao.spec.ts` |
| NAV-04 | O sistema deve oferecer um link "Pular para o conteúdo" e foco visível em todos os elementos operáveis por teclado. | revisão manual |
| NAV-05 | O sistema deve mostrar "Início" como primeiro link do menu e abrir o assistente de IA por um botão flutuante no canto inferior da tela, presente em todas as páginas menos na do próprio assistente. | `e2e/assistente.spec.ts` (abre pelo botão) |
| NAV-06 | Com sessão, a navbar deve mostrar a foto e o nome do perfil num botão que abre "Acessar conta" e "Sair"; o menu fecha com Esc (devolvendo o foco ao botão), com clique fora e ao trocar de página. | `e2e/navegacao.spec.ts` |
| NAV-07 | Ao abrir outra página, o sistema deve mostrá-la desde o topo e levar o foco ao conteúdo principal. Mudar filtros na mesma página não rola a tela, e "voltar" devolve a posição anterior. | `e2e/navegacao.spec.ts` |
| NAV-08 | Cada página deve ter um título próprio na aba do navegador; páginas de detalhe usam o nome do item. Item inexistente mostra um título (`h1`) dizendo que não foi encontrado. | `e2e/navegacao.spec.ts` |
| NAV-09 | Se um carregamento passar de 6 segundos, então o sistema deve avisar que o servidor está acordando (a API hiberna no plano gratuito). | `e2e/navegacao.spec.ts` |
| NAV-10 | Se uma lista (produtos, demandas, ofertas, pedidos, conversas ou favoritos) tiver mais de 20 itens, então o sistema deve dividi-la em páginas, com a página na URL, "voltar" devolvendo a anterior e o foco no início da lista. Página que não existe mais leva à última. | `e2e/paginacao.spec.ts` · API: `conversations.test.ts`, `test:db` |
| NAV-11 | Nenhuma página deve rolar para o lado, de 320 px a telas grandes. Se o menu completo não couber, então o sistema deve mostrar o botão "Menu". | `e2e/navegacao.spec.ts` |

## Cenários (BDD)

```gherkin
Funcionalidade: Navegação no celular

  Cenário: NAV-01 menu do celular
    Dado que estou no celular
    Quando toco em "Menu"
    Então vejo os links
    E o menu fecha quando aperto Esc ou escolho um link
```

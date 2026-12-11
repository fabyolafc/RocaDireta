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

## Cenários (BDD)

```gherkin
Funcionalidade: Navegação no celular

  Cenário: NAV-01 menu do celular
    Dado que estou no celular
    Quando toco em "Menu"
    Então vejo os links
    E o menu fecha quando aperto Esc ou escolho um link
```

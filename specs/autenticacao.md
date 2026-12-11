# Autenticação e acesso por papel

## Requisitos (EARS)

| ID | Requisito | Verificação |
|---|---|---|
| AUT-01 | Quando um visitante envia o cadastro com dados válidos, o sistema deve criar a conta com o papel escolhido (comprador ou produtor), iniciar a sessão e levá-lo à própria conta. | `e2e/autenticacao.spec.ts` |
| AUT-02 | Se um cadastro de produtor não tiver nome da propriedade, então o sistema deve recusá-lo e indicar o campo. | `e2e/autenticacao.spec.ts`; API: "exige nome da propriedade para produtor" |
| AUT-03 | Se o e-mail ou a senha estiverem errados, então o sistema deve recusar o login com uma mensagem genérica, sem dizer qual dos dois falhou. | `e2e/autenticacao.spec.ts`; API: "usa a mesma resposta para senha errada e e-mail inexistente" |
| AUT-04 | Enquanto não houver sessão válida, o sistema deve recusar áreas e endpoints protegidos (401 na API, redirecionamento para "Entrar" na interface). | `e2e/autenticacao.spec.ts`; `apps/api/test/authorization.test.ts` |
| AUT-05 | O sistema deve liberar a gestão de produtos só a produtores e a publicação de demandas só a compradores, verificando o papel no servidor. | `e2e/autenticacao.spec.ts`; `apps/api/test/authorization.test.ts` |
| AUT-06 | O sistema deve guardar só o hash da senha e recusar um e-mail já cadastrado, sem diferenciar maiúsculas. | `apps/api/test/password.test.ts`, `auth.test.ts` |

## Cenários (BDD)

```gherkin
Funcionalidade: Cadastro e acesso

  Cenário: AUT-01 comprador cria a conta
    Dado que estou na tela "Criar conta"
    Quando escolho "Comprar", preencho nome, e-mail, senha, cidade e UF
    E clico em "Criar conta"
    Então vejo a página "Minha conta" com o meu nome
    E o botão "Sair" aparece no menu

  Cenário: AUT-02 produtor sem propriedade
    Dado que escolhi "Vender" no cadastro
    Quando envio o formulário sem o nome da propriedade
    Então vejo "Informe o nome da propriedade."
    E continuo na tela de cadastro

  Cenário: AUT-03 senha errada
    Dado que tenho uma conta
    Quando entro com a senha errada
    Então vejo "E-mail ou senha inválidos."
    E continuo sem sessão

  Cenário: AUT-04 área logada sem sessão
    Quando abro "/minhas-demandas" sem estar logado
    Então sou levado para "Entrar"

  Cenário: AUT-05 papel errado
    Dado que estou logado como comprador
    Quando abro "/meus-produtos"
    Então vejo "Esta área não está disponível para o seu tipo de conta."

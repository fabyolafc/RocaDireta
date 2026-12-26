# Autenticação e acesso por papel

## Requisitos (EARS)

| ID | Requisito | Verificação |
|---|---|---|
| AUT-01 | Quando um visitante envia o cadastro com dados válidos e uma cidade da UF escolhida, o sistema deve criar a conta com o papel escolhido e levá-lo à tela de entrar, com o e-mail preenchido; ao entrar, deve levá-lo à página inicial. | `e2e/autenticacao.spec.ts`; API: `profileAndCities.test.ts` |
| AUT-02 | Se um cadastro de produtor não tiver nome da propriedade, então o sistema deve recusá-lo e indicar o campo. | `e2e/autenticacao.spec.ts`; API: "exige nome da propriedade para produtor" |
| AUT-03 | Se o e-mail ou a senha estiverem errados, então o sistema deve recusar o login com uma mensagem genérica, sem dizer qual dos dois falhou. | `e2e/autenticacao.spec.ts`; API: "usa a mesma resposta para senha errada e e-mail inexistente" |
| AUT-04 | Enquanto não houver sessão válida, o sistema deve recusar áreas e endpoints protegidos (401 na API, redirecionamento para "Entrar" na interface) e, depois do login, voltar à página que a pessoa tentou abrir. | `e2e/autenticacao.spec.ts`; `apps/api/test/authorization.test.ts` |
| AUT-05 | O sistema deve liberar a gestão de produtos só a produtores e a publicação de demandas só a compradores, verificando o papel no servidor. | `e2e/autenticacao.spec.ts`; `apps/api/test/authorization.test.ts` |
| AUT-06 | O sistema deve guardar só o hash da senha e recusar um e-mail já cadastrado, sem diferenciar maiúsculas. | `apps/api/test/password.test.ts`, `auth.test.ts` |
| AUT-07 | Se o cadastro for enviado sem a concordância com os Termos de uso e a Política de privacidade, então o sistema deve recusá-lo (também no servidor) e indicar o campo; com a concordância, deve gravar a versão aceita e a data. As duas páginas devem abrir sem login. | `e2e/autenticacao.spec.ts`; API: `termsAcceptance.test.ts` |
| AUT-08 | O sistema deve limitar tentativas por IP a cada 15 minutos, com contagens separadas para cadastro (50), login (20, só as que falham) e recuperação de senha (20). | API: "login bem-sucedido não gasta o limite" |

## Cenários (BDD)

```gherkin
Funcionalidade: Cadastro e acesso

  Cenário: AUT-01 comprador cria a conta
    Dado que estou na tela "Criar conta"
    Quando escolho "Comprar", preencho nome, e-mail e senha
    E escolho a UF "MG" e, na lista de cidades de MG, "Contagem"
    E clico em "Criar conta"
    Então vou para "Entrar" e vejo "Conta criada! Agora entre com seu e-mail e senha."
    Quando informo a senha e clico em "Entrar"
    Então vou para a página inicial com o botão "Sair" no menu

  Cenário: AUT-02 produtor sem propriedade
    Dado que escolhi "Vender" no cadastro
    Quando envio o formulário sem o nome da propriedade
    Então vejo "Informe o nome da propriedade."
    E continuo na tela de cadastro

  Cenário: AUT-07 cadastro sem aceitar os termos
    Dado que estou na tela "Criar conta"
    Quando preencho tudo, mas não marco "Li e aceito os Termos de uso e a Política de privacidade"
    E clico em "Criar conta"
    Então vejo "Para criar a conta, aceite os Termos de uso e a Política de privacidade."
    E continuo na tela de cadastro

  Cenário: AUT-03 senha errada
    Dado que tenho uma conta
    Quando entro com a senha errada
    Então vejo "E-mail ou senha inválidos."
    E continuo sem sessão

  Cenário: AUT-04 área logada sem sessão
    Quando abro "/minhas-demandas" sem estar logado
    Então sou levado para "Entrar"
    E, depois de entrar, volto para "/minhas-demandas"

  Cenário: AUT-05 papel errado
    Dado que estou logado como comprador
    Quando abro "/meus-produtos"
    Então vejo "Esta área não está disponível para o seu tipo de conta."

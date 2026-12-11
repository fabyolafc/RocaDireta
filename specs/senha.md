# Senha: recuperação por e-mail e troca

## Requisitos (EARS)

| ID | Requisito | Verificação |
|---|---|---|
| SEN-01 | Quando alguém pede para redefinir a senha, o sistema deve responder com a mesma mensagem exista ou não a conta e, se existir, enviar por e-mail um link de uso único que vale 30 minutos. | `e2e/senha.spec.ts`; API: `passwordReset.test.ts` |
| SEN-02 | Quando a pessoa abre o link válido e escolhe uma senha nova, o sistema deve trocar a senha, levá-la para "Entrar" e aceitar só a senha nova. | `e2e/senha.spec.ts`; API: "troca a senha: a nova entra, a antiga não" |
| SEN-03 | Se o link já foi usado, venceu, foi substituído por um mais novo ou é inventado, então o sistema deve recusá-lo sem trocar a senha e oferecer pedir um link novo. | `e2e/senha.spec.ts`; API: `passwordReset.test.ts` |
| SEN-04 | O sistema deve enviar no máximo um e-mail de redefinição por minuto para a mesma conta. | API: "não manda dois e-mails em menos de 1 minuto" |
| SEN-05 | Quando alguém logado informa a senha atual correta e uma senha nova, o sistema deve trocar a senha e invalidar links de redefinição pendentes; com a senha atual errada, deve recusar e indicar o campo. | `e2e/senha.spec.ts`; API: `PATCH /users/me/password` |
| SEN-06 | O sistema deve guardar só o hash do token, e o link deve levar o token no fragmento (`#token=`), que não chega a servidores nem vai no Referer. | API: "guarda só o hash do token" |

## Limitação conhecida

As sessões já abertas (JWT) continuam válidas até expirar depois de uma troca
de senha: a API não guarda sessões. Invalidá-las exigiria consultar o usuário
a cada requisição.

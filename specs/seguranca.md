# Segurança do site

## Requisitos (EARS)

| ID | Requisito | Verificação |
|---|---|---|
| SEG-01 | O site deve ser servido com CSP (scripts só da própria origem), `X-Frame-Options`, `X-Content-Type-Options` e `Referrer-Policy`, iguais aos de produção (`apps/web/vercel.json`). | `e2e/seguranca.spec.ts` |

## Cenários (BDD)

```gherkin
Funcionalidade: Cabeçalhos de segurança

  Cenário: SEG-01 página inicial
    Quando abro a página inicial
    Então a resposta traz a CSP e os demais cabeçalhos
    E ninguém consegue exibir o site dentro de outro (frame)
```

# Especificações do RoçaDireta

Critérios de aceite do MVP, escritos em **EARS** (requisitos) com cenários
**BDD** (Dado/Quando/Então). Cada critério tem um ID (`AUT-01`, `OFR-04`…)
que os testes citam no título: os e2e em `e2e/*.spec.ts` (Playwright, navegador
real) e, para regras que não aparecem na tela, os testes da API em
`apps/api/test`.

| Arquivo | Escopo |
|---|---|
| [autenticacao.md](autenticacao.md) | cadastro, login e acesso por papel |
| [produtos.md](produtos.md) | publicação e catálogo público |
| [demandas-ofertas.md](demandas-ofertas.md) | demanda do comprador, ofertas e aceite |
| [pedidos.md](pedidos.md) | pedidos, estoque e histórico de status |
| [chat.md](chat.md) | conversa entre comprador e produtor no pedido |
| [fotos.md](fotos.md) | fotos dos produtos |
| [perfil-conversas.md](perfil-conversas.md) | cidades por UF, edição da conta, quem vende e dúvida antes do pedido |
| [navegacao.md](navegacao.md) | menu, página inicial e acessibilidade básica |
| [assistente.md](assistente.md) | assistente de IA (consulta, nunca ação) |
| [seguranca.md](seguranca.md) | cabeçalhos de segurança do site |

Padrões EARS usados:

- **Ubíquo:** O sistema deve …
- **Evento:** Quando <gatilho>, o sistema deve …
- **Estado:** Enquanto <estado>, o sistema deve …
- **Indesejado:** Se <condição indesejada>, então o sistema deve …

Rodar os e2e (na raiz): `npm run test:e2e`. Sobe a API em memória (porta 3334,
LLM roteirizado) e o frontend (porta 5175) sozinho; não usa o banco nem a chave da IA.

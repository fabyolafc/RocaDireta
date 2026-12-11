import type { Role } from '../types/auth'

/** Perguntas prontas do assistente, por papel. Só preenchem o campo: quem envia é a pessoa. */
export const ASSISTANT_SUGGESTIONS: Record<Role, readonly string[]> = {
  PRODUCER: [
    'Tem comprador procurando o que eu produzo aqui no meu estado?',
    'Qual das demandas abertas combina melhor com os meus produtos?',
    'Quais demandas abertas vencem primeiro?',
    'Alguém está procurando ovos ou mel?',
  ],
  BUYER: [
    'Quem está vendendo alface perto de mim?',
    'Quais produtos de frutas estão disponíveis no meu estado?',
    'Tem produtor com entrega na minha cidade?',
    'Qual o menor preço de tomate no catálogo?',
  ],
  ADMIN: ['Quais demandas estão abertas agora?', 'Quais produtos foram publicados por último?'],
}

/** Exemplos da página inicial, para quem ainda não entrou. */
export const HOME_ASSISTANT_EXAMPLES = [
  'Tem tomate perto de Campinas?',
  'Quem procura ovos caipiras em Minas?',
  'Quais frutas estão à venda no meu estado?',
] as const

/** Link para o assistente com a pergunta já preenchida (não envia sozinho). */
export function assistantLink(question: string): string {
  return `/assistente?pergunta=${encodeURIComponent(question)}`
}

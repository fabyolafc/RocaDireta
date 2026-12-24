/**
 * Categoria "Outros" (migration 20261211210000_category_outros): abriga
 * produtos que não cabem nas demais. Por ser um balaio de coisas diferentes,
 * ela não conta como "mesma categoria" no matching e aparece por último na lista.
 */
export const CATCH_ALL_CATEGORY_SLUG = 'outros'

export function isCatchAllCategory(category: { slug: string } | null | undefined): boolean {
  return category?.slug === CATCH_ALL_CATEGORY_SLUG
}

/** Mantém a ordem recebida (por nome) e move "Outros" para o fim. */
export function withCatchAllLast<T extends { slug: string }>(categories: readonly T[]): T[] {
  return [
    ...categories.filter((c) => !isCatchAllCategory(c)),
    ...categories.filter((c) => isCatchAllCategory(c)),
  ]
}

/**
 * ID da categoria para o matching: "Outros" vira null, para que dois itens
 * sem relação nenhuma não ganhem pontos por "mesma categoria".
 */
export function categoryIdForMatching(category: { id: string; slug: string } | null | undefined): string | null {
  if (!category || isCatchAllCategory(category)) return null
  return category.id
}

/**
 * Categorias de origem animal. No Brasil, a venda desses produtos depende de
 * registro em serviço de inspeção sanitária (SIM municipal, SIE estadual ou
 * SIF federal). O produtor declara o registro ao publicar; a plataforma não o
 * verifica e diz isso na página do produto.
 */
export const INSPECTION_CATEGORY_SLUGS: readonly string[] = ['carnes-e-aves', 'peixes', 'laticinios', 'ovos', 'mel-e-derivados']

export function requiresInspection(category: { slug: string } | null | undefined): boolean {
  return category !== null && category !== undefined && INSPECTION_CATEGORY_SLUGS.includes(category.slug)
}

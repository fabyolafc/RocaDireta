import { CITIES_BY_STATE } from '../data/brazilianCities.js'

export type BrazilianState = keyof typeof CITIES_BY_STATE

/** Chave de comparação: sem acento, minúscula e com espaços normalizados. */
export function cityKey(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

const INDEX = new Map<BrazilianState, Map<string, string>>(
  (Object.keys(CITIES_BY_STATE) as BrazilianState[]).map((uf) => [
    uf,
    new Map(CITIES_BY_STATE[uf].map((name) => [cityKey(name), name])),
  ]),
)

export function citiesOf(state: BrazilianState): readonly string[] {
  return CITIES_BY_STATE[state]
}

/**
 * Nome oficial (IBGE) da cidade naquela UF, aceitando diferenças de acento e
 * maiúsculas ("sao paulo" → "São Paulo"); null se a cidade não for da UF.
 */
export function findCity(state: BrazilianState, input: string): string | null {
  return INDEX.get(state)?.get(cityKey(input)) ?? null
}

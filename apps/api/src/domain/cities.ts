import { CITIES_BY_STATE } from '../data/brazilianCities.js'

export type BrazilianState = keyof typeof CITIES_BY_STATE

function isBrazilianState(value: string): value is BrazilianState {
  return Object.hasOwn(CITIES_BY_STATE, value)
}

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

/** Como `findCity`, para UF ainda não conferida (ex.: lida do banco). */
export function findCityInState(state: string, input: string): string | null {
  return isBrazilianState(state) ? findCity(state, input) : null
}

const stripAccents = (name: string) => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '')

/**
 * Grafias para filtrar por cidade no banco: a digitada, a oficial (IBGE) e a
 * oficial sem acento. Assim "sao paulo" acha "São Paulo", e registros antigos
 * gravados como "Sao Paulo" continuam aparecendo. Sem UF, vale a de qualquer estado.
 */
export function citySpellings(input: string, state?: BrazilianState): string[] {
  const states = state ? [state] : [...INDEX.keys()]
  const official = states.flatMap((uf) => findCity(uf, input) ?? [])
  return [...new Set([input, ...official, ...official.map(stripAccents)])]
}

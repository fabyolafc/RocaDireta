import { httpClient } from './httpClient'

// As cidades de cada UF mudam raramente: guarda a resposta enquanto a aba estiver aberta.
const cache = new Map<string, Promise<string[]>>()

export const locationService = {
  cities(state: string): Promise<string[]> {
    let request = cache.get(state)
    if (!request) {
      request = httpClient
        .get<{ items: string[] }>(`/locations/states/${encodeURIComponent(state)}/cities`)
        .then((res) => res.items)
      // Se falhar, não guarda o erro: a próxima tentativa busca de novo.
      request.catch(() => cache.delete(state))
      cache.set(state, request)
    }
    return request
  },
}

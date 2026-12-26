import type { Demand, DemandDetail, DemandPayload, Interest, OfferPayload } from '../types/demand'
import type { Page } from '../types/product'
import { httpClient } from './httpClient'

const enc = encodeURIComponent

function toQuery(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') search.set(key, String(value))
  }
  const text = search.toString()
  return text ? `?${text}` : ''
}

export const demandService = {
  search: (params: { q?: string; state?: string; categoryId?: string; page?: number; pageSize?: number }) =>
    httpClient.get<Page<Demand>>(`/demands${toQuery(params)}`),

  mine: (page: number) => httpClient.get<Page<Demand>>(`/demands/mine?page=${page}`),

  get: (id: string) => httpClient.get<DemandDetail>(`/demands/${enc(id)}`),

  create: (payload: DemandPayload) => httpClient.post<{ demand: Demand }>('/demands', payload),

  close: (id: string) => httpClient.patch<{ demand: Demand }>(`/demands/${enc(id)}`, { status: 'CLOSED' }),

  cancel: (id: string) => httpClient.delete<{ demand: Demand }>(`/demands/${enc(id)}`),

  offer: (demandId: string, payload: OfferPayload) =>
    httpClient.post<{ interest: Interest }>(`/demands/${enc(demandId)}/interests`, payload),

  myOffers: (page: number) =>
    httpClient.get<Page<Interest & { demand: Demand }>>(`/interests/mine?page=${page}`),

  editOffer: (id: string, payload: Pick<OfferPayload, 'quantityOffered' | 'priceOffered'> & { message?: string | null }) =>
    httpClient.patch<{ interest: Interest }>(`/interests/${enc(id)}`, payload),

  withdrawOffer: (id: string) =>
    httpClient.patch<{ interest: Interest }>(`/interests/${enc(id)}`, { status: 'WITHDRAWN' }),

  /** Envia a versão vista para a API recusar se a oferta mudou nesse meio-tempo. */
  acceptOffer: (offer: Pick<Interest, 'id' | 'updatedAt'>) =>
    httpClient.patch<{ interest: Interest }>(`/interests/${enc(offer.id)}`, {
      status: 'ACCEPTED',
      expectedUpdatedAt: offer.updatedAt,
    }),

  rejectOffer: (id: string) =>
    httpClient.patch<{ interest: Interest }>(`/interests/${enc(id)}`, { status: 'REJECTED' }),
}

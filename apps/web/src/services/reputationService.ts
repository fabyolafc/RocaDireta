import type { Page } from '../types/product'
import type { OrderReviews, Producer, ProducerProfile, Review, ReviewPayload } from '../types/reputation'
import { httpClient } from './httpClient'

const enc = encodeURIComponent

export const reputationService = {
  producer: (id: string) => httpClient.get<{ producer: ProducerProfile }>(`/producers/${enc(id)}`),

  producerReviews: (id: string, page = 1) =>
    httpClient.get<Page<Review>>(`/producers/${enc(id)}/reviews?page=${page}&pageSize=10`),

  orderReviews: (orderId: string) => httpClient.get<{ reviews: OrderReviews }>(`/orders/${enc(orderId)}/reviews`),

  review: (orderId: string, payload: ReviewPayload) =>
    httpClient.post<{ reviews: OrderReviews }>(`/orders/${enc(orderId)}/reviews`, payload),

  updateReview: (orderId: string, payload: ReviewPayload) =>
    httpClient.put<{ reviews: OrderReviews }>(`/orders/${enc(orderId)}/reviews`, payload),

  removeReview: (orderId: string) => httpClient.delete<{ reviews: OrderReviews }>(`/orders/${enc(orderId)}/reviews`),

  favorites: (page: number) => httpClient.get<Page<Producer>>(`/favorites?page=${page}`),

  addFavorite: (producerId: string) => httpClient.post<null>(`/favorites/${enc(producerId)}`, {}),

  removeFavorite: (producerId: string) => httpClient.delete<null>(`/favorites/${enc(producerId)}`),
}

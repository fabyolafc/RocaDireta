import type { FavoriteRepository } from '../repositories/favoriteRepository.js'
import type { ProductRepository } from '../repositories/productRepository.js'
import type { ReviewRepository } from '../repositories/reviewRepository.js'
import type { AuthContext } from '../types/auth.js'
import type { Page, ProductProducer } from '../types/product.js'
import type { ProducerProfile, Review } from '../types/reputation.js'
import { notFound } from '../utils/errors.js'
import { toReview } from './reviewService.js'

const PRODUCER_NOT_FOUND = 'Produtor não encontrado.'

/** Perfil público do produtor, suas avaliações e os favoritos dos compradores. */
export function createProducerService(
  products: ProductRepository,
  reviews: ReviewRepository,
  favorites: FavoriteRepository,
) {
  async function findProducer(id: string): Promise<ProductProducer> {
    const producer = await products.findProducer(id)
    if (!producer) throw notFound(PRODUCER_NOT_FOUND)
    return producer
  }

  return {
    async profile(id: string, auth: AuthContext | undefined): Promise<ProducerProfile> {
      const producer = await findProducer(id)
      const [rating, isFavorite] = await Promise.all([
        reviews.summaryFor(id),
        auth?.role === 'BUYER' ? favorites.isFavorite(auth.userId, id) : Promise.resolve(null),
      ])
      return { ...producer, rating, isFavorite }
    },

    async reviews(id: string, page: number, pageSize: number): Promise<Page<Review>> {
      await findProducer(id)
      const result = await reviews.listFor(id, page, pageSize)
      return { ...result, items: result.items.map(toReview) }
    },

    async listFavorites(auth: AuthContext, page: number, pageSize: number): Promise<Page<ProductProducer>> {
      return favorites.list(auth.userId, page, pageSize)
    },

    async addFavorite(auth: AuthContext, producerId: string): Promise<void> {
      await findProducer(producerId)
      await favorites.add(auth.userId, producerId)
    },

    async removeFavorite(auth: AuthContext, producerId: string): Promise<void> {
      await favorites.remove(auth.userId, producerId)
    },
  }
}

export type ProducerService = ReturnType<typeof createProducerService>

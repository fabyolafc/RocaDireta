import type {
  Category,
  Page,
  Product,
  ProductPayload,
  ProductSearchParams,
  ProductStatus,
} from '../types/product'
import { apiUrl, httpClient } from './httpClient'

function toQuery(params: Record<string, string | number | boolean | undefined>): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') search.set(key, String(value))
  }
  const text = search.toString()
  return text ? `?${text}` : ''
}

export const productService = {
  categories: () => httpClient.get<{ items: Category[] }>('/categories'),

  search: (params: ProductSearchParams) =>
    httpClient.get<Page<Product>>(`/products${toQuery({ ...params })}`),

  get: (id: string) => httpClient.get<{ product: Product }>(`/products/${encodeURIComponent(id)}`),

  mine: (page: number) => httpClient.get<Page<Product>>(`/products/mine${toQuery({ page })}`),

  /** Todos os produtos ativos de quem está logado, para escolher num formulário. */
  async mineActive(): Promise<Product[]> {
    const active: Product[] = []
    let page = 1
    let totalPages = 1
    do {
      const result = await httpClient.get<Page<Product>>(`/products/mine${toQuery({ page, pageSize: 50 })}`)
      active.push(...result.items.filter((p) => p.status === 'ACTIVE'))
      totalPages = result.totalPages
      page += 1
    } while (page <= totalPages)
    return active
  },

  create: (payload: ProductPayload) => httpClient.post<{ product: Product }>('/products', payload),

  update: (id: string, payload: Partial<ProductPayload> & { status?: ProductStatus }) =>
    httpClient.patch<{ product: Product }>(`/products/${encodeURIComponent(id)}`, payload),

  addImage: (id: string, file: Blob) =>
    httpClient.upload<{ product: Product }>(`/products/${encodeURIComponent(id)}/images`, file),

  removeImage: (id: string, imageId: string) =>
    httpClient.delete<{ product: Product }>(
      `/products/${encodeURIComponent(id)}/images/${encodeURIComponent(imageId)}`,
    ),

  imageUrl: (imageId: string) => apiUrl(`/images/${encodeURIComponent(imageId)}`),
}

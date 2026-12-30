export type Unit = 'KG' | 'G' | 'UNIT' | 'DOZEN' | 'BUNCH' | 'HAND' | 'BOX' | 'SACK' | 'LITER'
export type ProductStatus = 'ACTIVE' | 'INACTIVE'
export type ProductSort = 'recent' | 'price_asc' | 'price_desc'

export interface Category {
  id: string
  name: string
  slug: string
  icon: string | null
  /** Origem animal: anunciar exige declarar registro de inspeção (SIM/SIE/SIF). */
  requiresInspection: boolean
}

export interface ProductImageRef {
  id: string
}

/** Limites conferidos também no servidor. */
export const MAX_IMAGES_PER_PRODUCT = 5
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024

export interface Product {
  id: string
  name: string
  description: string | null
  category: Pick<Category, 'id' | 'name' | 'slug'>
  quantity: string
  unit: Unit
  price: string
  availableDate: string
  deliveryAvailable: boolean
  pickupAvailable: boolean
  status: ProductStatus
  /** Produtor declarou registro em serviço de inspeção (não verificado pela plataforma). */
  inspectionDeclared: boolean
  /** Número do registro informado pelo produtor, se houver. */
  inspectionRegistry: string | null
  /** A primeira é a capa. */
  images: ProductImageRef[]
  producer: {
    id: string
    /** Só o primeiro nome (o nome completo não é público). */
    firstName: string
    farmName: string | null
    productionType: string | null
    /** Apresentação da propriedade escrita pelo produtor. */
    about: string | null
    /** Frase curta do produtor. */
    slogan: string | null
    /** Foto de perfil; null sem foto. */
    avatarId: string | null
    memberSince: string
    city: string
    state: string
  }
  createdAt: string
  updatedAt: string
}

export interface Page<T> {
  items: T[]
  page: number
  pageSize: number
  total: number
  totalPages: number
}

export interface ProductPayload {
  name: string
  description?: string | null
  categoryId: string
  quantity: string
  unit: Unit
  price: string
  availableDate?: string
  deliveryAvailable: boolean
  pickupAvailable: boolean
  inspectionDeclared?: boolean
  inspectionRegistry?: string | null
}

export interface ProductSearchParams {
  q?: string
  categoryId?: string
  /** Só os produtos de um produtor (perfil público). */
  producerId?: string
  state?: string
  city?: string
  delivery?: boolean
  sort?: ProductSort
  page?: number
  pageSize?: number
}

/** Rótulos no singular e no plural para "R$ 3,50 / maço" e "12 maços". */
export const UNIT_LABELS: Record<Unit, { one: string; many: string }> = {
  KG: { one: 'kg', many: 'kg' },
  G: { one: 'g', many: 'g' },
  UNIT: { one: 'unidade', many: 'unidades' },
  DOZEN: { one: 'dúzia', many: 'dúzias' },
  BUNCH: { one: 'maço', many: 'maços' },
  HAND: { one: 'penca', many: 'pencas' },
  BOX: { one: 'caixa', many: 'caixas' },
  SACK: { one: 'saca', many: 'sacas' },
  LITER: { one: 'litro', many: 'litros' },
}

export const UNITS: Unit[] = ['KG', 'G', 'UNIT', 'DOZEN', 'BUNCH', 'HAND', 'BOX', 'SACK', 'LITER']

export function isUnit(value: string): value is Unit {
  return (UNITS as string[]).includes(value)
}

export const PRODUCT_SORTS: ProductSort[] = ['recent', 'price_asc', 'price_desc']

export function isProductSort(value: string | null): value is ProductSort {
  return value !== null && (PRODUCT_SORTS as string[]).includes(value)
}

// Tipos de domínio de produtos e categorias. Valores decimais trafegam como
// string ("12.50") para nunca passarem por ponto flutuante.

export const UNITS = ['KG', 'G', 'UNIT', 'DOZEN', 'BUNCH', 'HAND', 'BOX', 'SACK', 'LITER'] as const
export type Unit = (typeof UNITS)[number]

export const PRODUCT_STATUSES = ['ACTIVE', 'INACTIVE'] as const
export type ProductStatus = (typeof PRODUCT_STATUSES)[number]

export interface Category {
  id: string
  name: string
  slug: string
  icon: string | null
}

/** Categoria como a API lista: diz se exige declaração de inspeção sanitária. */
export type CategoryView = Category & { requiresInspection: boolean }

/** Dados públicos mínimos do produtor exibidos junto ao produto. */
export interface ProductProducer {
  id: string
  /** Só o primeiro nome: o nome completo não é exposto publicamente. */
  firstName: string
  farmName: string | null
  /** Ex.: orgânico, agroecológico (informado pelo produtor). */
  productionType: string | null
  /** Apresentação da propriedade, escrita pelo produtor. */
  about: string | null
  /** Frase curta do produtor, exibida junto ao nome da propriedade. */
  slogan: string | null
  /** Foto de perfil (GET /avatars/:id); null sem foto. */
  avatarId: string | null
  city: string
  state: string
  /** Quando o produtor entrou no RoçaDireta. */
  memberSince: Date
}

/** Referência a uma foto; o arquivo é servido em GET /images/:id. */
export interface ProductImageRef {
  id: string
}

export interface Product {
  id: string
  name: string
  description: string | null
  category: Pick<Category, 'id' | 'name' | 'slug'>
  /** Estoque atual, decimal com até 3 casas. */
  quantity: string
  unit: Unit
  /** Preço por unidade em BRL, sempre com 2 casas. */
  price: string
  /** Data ISO (AAAA-MM-DD) a partir da qual o produto está disponível. */
  availableDate: string
  deliveryAvailable: boolean
  pickupAvailable: boolean
  status: ProductStatus
  /**
   * Produtor declarou registro em serviço de inspeção (SIM/SIE/SIF). Só faz
   * sentido em categoria de origem animal; nas demais é sempre false.
   */
  inspectionDeclared: boolean
  /** Número do registro informado pelo produtor (opcional, não verificado). */
  inspectionRegistry: string | null
  /** Fotos na ordem em que foram enviadas; a primeira é a capa. */
  images: ProductImageRef[]
  producer: ProductProducer
  createdAt: Date
  updatedAt: Date
}

export interface Page<T> {
  items: T[]
  page: number
  pageSize: number
  total: number
  totalPages: number
}

/**
 * Cópia dos dados pessoais da conta (direito de acesso e portabilidade, LGPD).
 * Só dados da própria pessoa: da outra parte de um pedido vai só o primeiro
 * nome. Valores decimais em string; datas em ISO.
 */
export interface AccountExport {
  exportedAt: string
  account: {
    id: string
    name: string
    email: string
    phone: string | null
    role: string
    city: string
    state: string
    createdAt: string
    termsVersion: string | null
    termsAcceptedAt: string | null
  }
  producerProfile: {
    farmName: string
    description: string | null
    productionType: string | null
    slogan: string | null
  } | null
  products: {
    id: string
    name: string
    description: string | null
    category: string
    quantity: string
    unit: string
    price: string
    status: string
    inspectionDeclared: boolean
    inspectionRegistry: string | null
    photos: number
    createdAt: string
  }[]
  demands: {
    id: string
    productName: string
    quantity: string
    unit: string
    maxPrice: string | null
    neededUntil: string
    deliveryCity: string
    deliveryState: string
    status: string
    createdAt: string
  }[]
  offers: {
    id: string
    demandId: string
    quantityOffered: string
    priceOffered: string
    message: string | null
    status: string
    createdAt: string
  }[]
  orders: {
    id: string
    myRole: 'BUYER' | 'PRODUCER'
    otherPartyFirstName: string
    productName: string
    quantity: string
    unit: string
    unitPrice: string
    totalPrice: string
    deliveryMethod: string
    notes: string | null
    status: string
    createdAt: string
  }[]
  messagesSent: {
    orderId: string | null
    conversationId: string | null
    content: string
    createdAt: string
  }[]
  reviewsGiven: { orderId: string; rating: number; comment: string | null; createdAt: string }[]
  reviewsReceived: { orderId: string; rating: number; comment: string | null; createdAt: string }[]
  favoriteProducers: { producerId: string; farmName: string | null; firstName: string }[]
}

/** Nome que aparece no lugar de quem excluiu a conta (pedidos, avaliações). */
export const DELETED_NAME = 'Conta excluída'

/** Pedido em andamento impede excluir a conta (a outra parte depende dele). */
export const OPEN_ORDER_STATUSES = ['PENDING', 'ACCEPTED', 'READY'] as const

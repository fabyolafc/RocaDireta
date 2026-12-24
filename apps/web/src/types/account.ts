import type { Role } from './auth'
import type { DemandStatus, InterestStatus } from './demand'
import type { DeliveryMethod, OrderStatus } from './order'
import type { ProductStatus, Unit } from './product'

/** Cópia dos dados da conta (GET /users/me/export). Decimais em string, datas em ISO. */
export interface AccountExport {
  exportedAt: string
  account: {
    id: string
    name: string
    email: string
    phone: string | null
    role: Role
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
    unit: Unit
    price: string
    status: ProductStatus
    inspectionDeclared: boolean
    inspectionRegistry: string | null
    photos: number
    createdAt: string
  }[]
  demands: {
    id: string
    productName: string
    quantity: string
    unit: Unit
    maxPrice: string | null
    neededUntil: string
    deliveryCity: string
    deliveryState: string
    status: DemandStatus
    createdAt: string
  }[]
  offers: {
    id: string
    demandId: string
    quantityOffered: string
    priceOffered: string
    message: string | null
    status: InterestStatus
    createdAt: string
  }[]
  orders: {
    id: string
    myRole: 'BUYER' | 'PRODUCER'
    otherPartyFirstName: string
    productName: string
    quantity: string
    unit: Unit
    unitPrice: string
    totalPrice: string
    deliveryMethod: DeliveryMethod
    notes: string | null
    status: OrderStatus
    createdAt: string
  }[]
  messagesSent: { orderId: string | null; conversationId: string | null; content: string; createdAt: string }[]
  reviewsGiven: { orderId: string; rating: number; comment: string | null; createdAt: string }[]
  reviewsReceived: { orderId: string; rating: number; comment: string | null; createdAt: string }[]
  favoriteProducers: { producerId: string; farmName: string | null; firstName: string }[]
}

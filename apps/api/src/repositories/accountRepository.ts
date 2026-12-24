import { randomBytes } from 'node:crypto'

import type { PrismaClient } from '@prisma/client'

import { DELETED_NAME, OPEN_ORDER_STATUSES, type AccountExport } from '../types/account.js'
import { dbDateToIso } from '../utils/date.js'
import { firstName } from './productRepository.js'

export interface AccountRepository {
  /** Pedidos em andamento (pendente, aceito ou pronto) em que a pessoa é parte. */
  countOpenOrders(userId: string): Promise<number>
  /** Apaga ou troca os dados pessoais, numa transação. Ver DELETED_* e anonymize. */
  anonymize(userId: string, at: Date): Promise<void>
  exportData(userId: string, at: Date): Promise<AccountExport | null>
}

export const DELETED_CITY = 'Não informada'
export const REMOVED_MESSAGE = '[mensagem removida]'

/** E-mail que nunca recebe nada (.invalid é reservado) e mantém o índice único. */
export function deletedEmail(userId: string): string {
  return `excluida-${userId}@conta-excluida.invalid`
}

/** Hash que nenhuma senha produz: a conta não entra mais. */
export function unusablePasswordHash(): string {
  return `excluida$${randomBytes(16).toString('base64url')}`
}

const iso = (d: Date) => d.toISOString()

export function createPrismaAccountRepository(prisma: PrismaClient): AccountRepository {
  return {
    async countOpenOrders(userId) {
      return prisma.order.count({
        where: { OR: [{ buyerId: userId }, { producerId: userId }], status: { in: [...OPEN_ORDER_STATUSES] } },
      })
    },

    async anonymize(userId, at) {
      await prisma.$transaction([
        // Arquivos e dados só da pessoa: apagados.
        prisma.productImage.deleteMany({ where: { product: { producerId: userId } } }),
        prisma.userAvatar.deleteMany({ where: { userId } }),
        prisma.producerProfile.deleteMany({ where: { userId } }),
        prisma.passwordResetToken.deleteMany({ where: { userId } }),
        prisma.favorite.deleteMany({ where: { OR: [{ buyerId: userId }, { producerId: userId }] } }),
        // Anúncios saem do catálogo; o registro fica por causa dos pedidos antigos.
        prisma.product.updateMany({
          where: { producerId: userId },
          data: { status: 'INACTIVE', description: null, inspectionRegistry: null },
        }),
        prisma.demand.updateMany({ where: { buyerId: userId, status: 'OPEN' }, data: { status: 'CANCELLED' } }),
        prisma.demandInterest.updateMany({
          where: { producerId: userId, status: 'PENDING' },
          data: { status: 'WITHDRAWN' },
        }),
        // Conversas antes do pedido: o texto sai. Mensagens de pedido ficam
        // (registro da negociação para a outra parte), com o autor anônimo.
        prisma.message.updateMany({
          where: { senderId: userId, conversationId: { not: null } },
          data: { content: REMOVED_MESSAGE },
        }),
        prisma.review.updateMany({ where: { reviewerId: userId }, data: { comment: null } }),
        prisma.user.update({
          where: { id: userId },
          data: {
            name: DELETED_NAME,
            email: deletedEmail(userId),
            phone: null,
            passwordHash: unusablePasswordHash(),
            city: DELETED_CITY,
            latitude: null,
            longitude: null,
            termsVersion: null,
            termsAcceptedAt: null,
            deletedAt: at,
          },
        }),
      ])
    },

    async exportData(userId, at) {
      const user = await prisma.user.findFirst({
        where: { id: userId, deletedAt: null },
        include: { producerProfile: true },
      })
      if (!user) return null

      const [products, demands, offers, orders, messages, given, received, favorites] = await Promise.all([
        prisma.product.findMany({
          where: { producerId: userId },
          include: { category: { select: { name: true } }, _count: { select: { images: true } } },
          orderBy: { createdAt: 'asc' },
        }),
        prisma.demand.findMany({ where: { buyerId: userId }, orderBy: { createdAt: 'asc' } }),
        prisma.demandInterest.findMany({ where: { producerId: userId }, orderBy: { createdAt: 'asc' } }),
        prisma.order.findMany({
          where: { OR: [{ buyerId: userId }, { producerId: userId }] },
          include: { buyer: { select: { name: true } }, producer: { select: { name: true } } },
          orderBy: { createdAt: 'asc' },
        }),
        prisma.message.findMany({ where: { senderId: userId }, orderBy: { createdAt: 'asc' } }),
        prisma.review.findMany({ where: { reviewerId: userId }, orderBy: { createdAt: 'asc' } }),
        prisma.review.findMany({ where: { reviewedUserId: userId }, orderBy: { createdAt: 'asc' } }),
        prisma.favorite.findMany({
          where: { buyerId: userId },
          include: { producer: { select: { name: true, producerProfile: { select: { farmName: true } } } } },
          orderBy: { createdAt: 'asc' },
        }),
      ])

      const review = (r: (typeof given)[number]) => ({
        orderId: r.orderId,
        rating: r.rating,
        comment: r.comment,
        createdAt: iso(r.createdAt),
      })

      return {
        exportedAt: iso(at),
        account: {
          id: user.id,
          name: user.name,
          email: user.email,
          phone: user.phone,
          role: user.role,
          city: user.city,
          state: user.state,
          createdAt: iso(user.createdAt),
          termsVersion: user.termsVersion,
          termsAcceptedAt: user.termsAcceptedAt ? iso(user.termsAcceptedAt) : null,
        },
        producerProfile: user.producerProfile
          ? {
              farmName: user.producerProfile.farmName,
              description: user.producerProfile.description,
              productionType: user.producerProfile.productionType,
              slogan: user.producerProfile.slogan,
            }
          : null,
        products: products.map((p) => ({
          id: p.id,
          name: p.name,
          description: p.description,
          category: p.category.name,
          quantity: p.quantity.toString(),
          unit: p.unit,
          price: p.price.toFixed(2),
          status: p.status,
          inspectionDeclared: p.inspectionDeclared,
          inspectionRegistry: p.inspectionRegistry,
          photos: p._count.images,
          createdAt: iso(p.createdAt),
        })),
        demands: demands.map((d) => ({
          id: d.id,
          productName: d.productName,
          quantity: d.quantity.toString(),
          unit: d.unit,
          maxPrice: d.maxPrice ? d.maxPrice.toFixed(2) : null,
          neededUntil: dbDateToIso(d.neededUntil),
          deliveryCity: d.deliveryCity,
          deliveryState: d.deliveryState,
          status: d.status,
          createdAt: iso(d.createdAt),
        })),
        offers: offers.map((o) => ({
          id: o.id,
          demandId: o.demandId,
          quantityOffered: o.quantityOffered.toString(),
          priceOffered: o.priceOffered.toFixed(2),
          message: o.message,
          status: o.status,
          createdAt: iso(o.createdAt),
        })),
        orders: orders.map((o) => {
          const myRole = o.buyerId === userId ? ('BUYER' as const) : ('PRODUCER' as const)
          return {
            id: o.id,
            myRole,
            otherPartyFirstName: firstName(myRole === 'BUYER' ? o.producer.name : o.buyer.name),
            productName: o.productName,
            quantity: o.quantity.toString(),
            unit: o.unit,
            unitPrice: o.unitPrice.toFixed(2),
            totalPrice: o.totalPrice.toFixed(2),
            deliveryMethod: o.deliveryMethod,
            notes: o.notes,
            status: o.status,
            createdAt: iso(o.createdAt),
          }
        }),
        messagesSent: messages.map((m) => ({
          orderId: m.orderId,
          conversationId: m.conversationId,
          content: m.content,
          createdAt: iso(m.createdAt),
        })),
        reviewsGiven: given.map(review),
        reviewsReceived: received.map(review),
        favoriteProducers: favorites.map((f) => ({
          producerId: f.producerId,
          farmName: f.producer.producerProfile?.farmName ?? null,
          firstName: firstName(f.producer.name),
        })),
      }
    },
  }
}

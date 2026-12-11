import { Prisma, type PrismaClient } from '@prisma/client'

import type { PublicUser, Role, UserWithPassword } from '../types/auth.js'
import { conflict } from '../utils/errors.js'

export interface CreateUserData {
  name: string
  email: string
  passwordHash: string
  phone: string | null
  role: Role
  city: string
  state: string
  producerProfile: {
    farmName: string
    description: string | null
    productionType: string | null
  } | null
}

export interface UpdateUserData {
  name?: string
  phone?: string | null
  city?: string
  state?: string
  producerProfile?: {
    farmName?: string
    description?: string | null
    productionType?: string | null
  }
}

export interface UserRepository {
  findByEmail(email: string): Promise<UserWithPassword | null>
  findById(id: string): Promise<PublicUser | null>
  /** Lança AppError 409 se o e-mail já existir. */
  create(data: CreateUserData): Promise<PublicUser>
  /** Atualiza os próprios dados (e o perfil de produtor, se houver) numa transação. */
  update(id: string, data: UpdateUserData): Promise<PublicUser>
}

export const EMAIL_IN_USE_MESSAGE = 'Este e-mail já está cadastrado.'

const publicSelect = {
  id: true,
  name: true,
  email: true,
  phone: true,
  role: true,
  city: true,
  state: true,
  createdAt: true,
  producerProfile: {
    select: { farmName: true, description: true, productionType: true },
  },
} satisfies Prisma.UserSelect

export function createPrismaUserRepository(prisma: PrismaClient): UserRepository {
  return {
    async findByEmail(email) {
      return prisma.user.findUnique({
        where: { email },
        select: { ...publicSelect, passwordHash: true },
      })
    },

    async findById(id) {
      return prisma.user.findUnique({ where: { id }, select: publicSelect })
    },

    async update(id, { producerProfile, ...user }) {
      return prisma.user.update({
        where: { id },
        data: {
          ...user,
          ...(producerProfile ? { producerProfile: { update: producerProfile } } : {}),
        },
        select: publicSelect,
      })
    },

    async create({ producerProfile, ...user }) {
      try {
        // Usuário e perfil de produtor são criados juntos (nested write = uma transação).
        return await prisma.user.create({
          data: {
            ...user,
            producerProfile: producerProfile ? { create: producerProfile } : undefined,
          },
          select: publicSelect,
        })
      } catch (err) {
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
          throw conflict(EMAIL_IN_USE_MESSAGE)
        }
        throw err
      }
    },
  }
}

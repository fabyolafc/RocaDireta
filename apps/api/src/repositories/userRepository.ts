import { Prisma, type PrismaClient } from '@prisma/client'

import { isImageType, type StoredImage } from '../domain/imageFiles.js'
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
    slogan: string | null
  } | null
  /** Versão dos termos aceita no cadastro e quando. */
  termsVersion: string
  termsAcceptedAt: Date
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
    slogan?: string | null
  }
}

export interface UserRepository {
  findByEmail(email: string): Promise<UserWithPassword | null>
  /** Null também para conta excluída. */
  findById(id: string): Promise<PublicUser | null>
  /** Lança AppError 409 se o e-mail já existir. */
  create(data: CreateUserData): Promise<PublicUser>
  /** Atualiza os próprios dados (e o perfil de produtor, se houver) numa transação. */
  update(id: string, data: UpdateUserData): Promise<PublicUser>
  /** Troca a foto de perfil (a anterior é apagada); a nova recebe um id novo. */
  setAvatar(userId: string, image: StoredImage): Promise<PublicUser>
  /** Apaga a foto de perfil, se houver. */
  removeAvatar(userId: string): Promise<PublicUser>
  findAvatar(avatarId: string): Promise<StoredImage | null>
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
    select: { farmName: true, description: true, productionType: true, slogan: true },
  },
  avatar: { select: { id: true } },
} satisfies Prisma.UserSelect

type UserRow = Prisma.UserGetPayload<{ select: typeof publicSelect }>

function toPublicUser({ avatar, ...user }: UserRow): PublicUser {
  return { ...user, avatarId: avatar?.id ?? null }
}

export function createPrismaUserRepository(prisma: PrismaClient): UserRepository {
  return {
    async findByEmail(email) {
      const row = await prisma.user.findFirst({
        where: { email, deletedAt: null },
        select: { ...publicSelect, passwordHash: true },
      })
      return row ? { ...toPublicUser(row), passwordHash: row.passwordHash } : null
    },

    async findById(id) {
      // Conta excluída responde como inexistente (e o token dela deixa de valer).
      const row = await prisma.user.findFirst({ where: { id, deletedAt: null }, select: publicSelect })
      return row ? toPublicUser(row) : null
    },

    async setAvatar(userId, { mimeType, data }) {
      // Apaga e cria na mesma transação: o id muda, e a URL antiga deixa de valer.
      const [, row] = await prisma.$transaction([
        prisma.userAvatar.deleteMany({ where: { userId } }),
        prisma.user.update({
          where: { id: userId },
          data: { avatar: { create: { mimeType, data, sizeBytes: data.length } } },
          select: publicSelect,
        }),
      ])
      return toPublicUser(row)
    },

    async removeAvatar(userId) {
      const [, row] = await prisma.$transaction([
        prisma.userAvatar.deleteMany({ where: { userId } }),
        prisma.user.findUniqueOrThrow({ where: { id: userId }, select: publicSelect }),
      ])
      return toPublicUser(row)
    },

    async findAvatar(avatarId) {
      const row = await prisma.userAvatar.findUnique({
        where: { id: avatarId },
        select: { mimeType: true, data: true },
      })
      // O CHECK do banco garante o tipo; a checagem aqui só estreita o tipo do TS.
      if (!row || !isImageType(row.mimeType)) return null
      return { mimeType: row.mimeType, data: row.data }
    },

    async update(id, { producerProfile, ...user }) {
      const row = await prisma.user.update({
        where: { id },
        data: {
          ...user,
          ...(producerProfile ? { producerProfile: { update: producerProfile } } : {}),
        },
        select: publicSelect,
      })
      return toPublicUser(row)
    },

    async create({ producerProfile, ...user }) {
      try {
        // Usuário e perfil de produtor são criados juntos (nested write = uma transação).
        const row = await prisma.user.create({
          data: {
            ...user,
            producerProfile: producerProfile ? { create: producerProfile } : undefined,
          },
          select: publicSelect,
        })
        return toPublicUser(row)
      } catch (err) {
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
          throw conflict(EMAIL_IN_USE_MESSAGE)
        }
        throw err
      }
    },
  }
}

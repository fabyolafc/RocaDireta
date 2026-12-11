import { randomUUID } from 'node:crypto'

import { createApp } from '../src/app.js'
import {
  EMAIL_IN_USE_MESSAGE,
  type CreateUserData,
  type UserRepository,
} from '../src/repositories/userRepository.js'
import type { PublicUser, UserWithPassword } from '../src/types/auth.js'
import { conflict } from '../src/utils/errors.js'
import { createTokenService } from '../src/utils/token.js'

export const TEST_SECRET = 'test-secret-with-at-least-32-characters!!'

/** Repositório em memória com o mesmo contrato do repositório Prisma. */
export function createInMemoryUserRepository(): UserRepository & { all(): UserWithPassword[] } {
  const users = new Map<string, UserWithPassword>()

  const toPublic = ({ passwordHash: _omit, ...user }: UserWithPassword): PublicUser => user

  return {
    all: () => [...users.values()],

    async findByEmail(email) {
      return [...users.values()].find((u) => u.email === email) ?? null
    },

    async findById(id) {
      const user = users.get(id)
      return user ? toPublic(user) : null
    },

    async create(data: CreateUserData) {
      if ([...users.values()].some((u) => u.email === data.email)) {
        throw conflict(EMAIL_IN_USE_MESSAGE)
      }
      const user: UserWithPassword = {
        ...data,
        id: randomUUID(),
        createdAt: new Date(),
      }
      users.set(user.id, user)
      return toPublic(user)
    },
  }
}

export function buildTestApp() {
  const users = createInMemoryUserRepository()
  const tokens = createTokenService(TEST_SECRET, '15m')
  const app = createApp({ webOrigin: 'http://localhost:5173', users, tokens })
  return { app, users, tokens }
}

export const validBuyer = {
  name: 'Restaurante Sabor da Terra',
  email: 'compras@sabordaterra.test',
  password: 'senha-segura-123',
  city: 'Campinas',
  state: 'SP',
  role: 'BUYER',
} as const

export const validProducer = {
  name: 'Maria Produtora',
  email: 'maria@sitio.test',
  password: 'senha-segura-456',
  city: 'Atibaia',
  state: 'SP',
  role: 'PRODUCER',
  producerProfile: { farmName: 'Sítio Boa Vista', productionType: 'orgânico' },
} as const

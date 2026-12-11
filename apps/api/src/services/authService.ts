import type { UserRepository } from '../repositories/userRepository.js'
import { EMAIL_IN_USE_MESSAGE } from '../repositories/userRepository.js'
import type { LoginInput, RegisterInput } from '../schemas/auth.js'
import type { PublicUser } from '../types/auth.js'
import { conflict, notFound, unauthenticated } from '../utils/errors.js'
import { getDummyHash, hashPassword, verifyPassword } from '../utils/password.js'
import type { TokenService } from '../utils/token.js'

export interface AuthResult {
  token: string
  user: PublicUser
}

// Mesma mensagem para e-mail inexistente e senha errada.
const INVALID_CREDENTIALS = 'E-mail ou senha inválidos.'

export function createAuthService(users: UserRepository, tokens: TokenService) {
  return {
    async register(input: RegisterInput): Promise<AuthResult> {
      if (await users.findByEmail(input.email)) {
        throw conflict(EMAIL_IN_USE_MESSAGE)
      }

      const user = await users.create({
        name: input.name,
        email: input.email,
        passwordHash: await hashPassword(input.password),
        phone: input.phone ?? null,
        role: input.role,
        city: input.city,
        state: input.state,
        producerProfile:
          input.role === 'PRODUCER' && input.producerProfile
            ? {
                farmName: input.producerProfile.farmName,
                description: input.producerProfile.description ?? null,
                productionType: input.producerProfile.productionType ?? null,
              }
            : null,
      })

      const token = await tokens.sign({ userId: user.id, role: user.role })
      return { token, user }
    },

    async login(input: LoginInput): Promise<AuthResult> {
      const found = await users.findByEmail(input.email)
      const ok = await verifyPassword(input.password, found?.passwordHash ?? (await getDummyHash()))
      if (!found || !ok) {
        throw unauthenticated(INVALID_CREDENTIALS)
      }

      const { passwordHash: _omit, ...user } = found
      const token = await tokens.sign({ userId: user.id, role: user.role })
      return { token, user }
    },

    async getMe(userId: string): Promise<PublicUser> {
      const user = await users.findById(userId)
      // Token válido de usuário que não existe mais.
      if (!user) throw notFound('Usuário não encontrado.')
      return user
    },
  }
}

export type AuthService = ReturnType<typeof createAuthService>

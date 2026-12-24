import type { UserRepository } from '../repositories/userRepository.js'
import { EMAIL_IN_USE_MESSAGE } from '../repositories/userRepository.js'
import { findCity, type BrazilianState } from '../domain/cities.js'
import { CURRENT_TERMS_VERSION } from '../domain/legal.js'
import { BRAZILIAN_STATES, type LoginInput, type RegisterInput, type UpdateMeInput } from '../schemas/auth.js'
import type { StoredImage } from '../domain/imageFiles.js'
import type { PublicUser } from '../types/auth.js'
import { AppError, conflict, notFound, unauthenticated } from '../utils/errors.js'
import { getDummyHash, hashPassword, verifyPassword } from '../utils/password.js'
import type { TokenService } from '../utils/token.js'
import { prepareImage } from './imageUpload.js'

export interface AuthResult {
  token: string
  user: PublicUser
}

function fieldError(path: string, message: string): AppError {
  return new AppError(400, 'VALIDATION_ERROR', 'Dados inválidos. Revise os campos destacados.', [{ path, message }])
}

function isState(value: string): value is BrazilianState {
  return (BRAZILIAN_STATES as readonly string[]).includes(value)
}

/** Nome oficial da cidade na UF; null se não pertencer (ou se a UF guardada for inválida). */
function findCityInState(state: string, city: string): string | null {
  return isState(state) ? findCity(state, city) : null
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
                slogan: input.producerProfile.slogan || null,
              }
            : null,
        // O schema só aceita acceptTerms: true; grava qual versão e quando.
        termsVersion: CURRENT_TERMS_VERSION,
        termsAcceptedAt: new Date(),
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

    async updateMe(userId: string, input: UpdateMeInput): Promise<PublicUser> {
      const current = await users.findById(userId)
      if (!current) throw notFound('Usuário não encontrado.')

      if (input.producerProfile && current.role !== 'PRODUCER') {
        throw fieldError('producerProfile', 'Só produtores têm dados da propriedade.')
      }

      // Cidade e UF andam juntas: a cidade precisa ser da UF (nova ou atual).
      let location: { city: string; state: string } | undefined
      if (input.city !== undefined || input.state !== undefined) {
        const state = input.state ?? current.state
        const city = findCityInState(state, input.city ?? current.city)
        if (!city) throw fieldError('city', 'Escolha uma cidade da UF selecionada.')
        location = { city, state }
      }

      const { city: _c, state: _s, ...rest } = input
      return users.update(userId, { ...rest, ...location })
    },

    /** Foto de perfil nova: tipo conferido pelo conteúdo e sem metadados (GPS). */
    async setAvatar(userId: string, file: Uint8Array): Promise<PublicUser> {
      const image = prepareImage(file)
      if (!(await users.findById(userId))) throw notFound('Usuário não encontrado.')
      return users.setAvatar(userId, image)
    },

    async removeAvatar(userId: string): Promise<PublicUser> {
      if (!(await users.findById(userId))) throw notFound('Usuário não encontrado.')
      return users.removeAvatar(userId)
    },

    /**
     * Arquivo da foto. Pública como as fotos de produto: o id é um UUID
     * aleatório que só aparece junto do perfil (a tag <img> não envia o token).
     */
    async getAvatar(avatarId: string): Promise<StoredImage> {
      const avatar = await users.findAvatar(avatarId)
      if (!avatar) throw notFound('Foto não encontrada.')
      return avatar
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

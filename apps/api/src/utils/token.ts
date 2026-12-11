import { jwtVerify, SignJWT } from 'jose'

import type { Role } from '../types/auth.js'

const ISSUER = 'rocadireta-api'
const AUDIENCE = 'rocadireta-web'
const ROLES: readonly Role[] = ['PRODUCER', 'BUYER', 'ADMIN']

export interface TokenPayload {
  userId: string
  role: Role
}

export interface TokenService {
  sign(payload: TokenPayload): Promise<string>
  /** Retorna null para token inválido, expirado ou adulterado. */
  verify(token: string): Promise<TokenPayload | null>
}

export function createTokenService(secret: string, expiresIn: string): TokenService {
  const key = new TextEncoder().encode(secret)

  return {
    async sign({ userId, role }) {
      return new SignJWT({ role })
        .setProtectedHeader({ alg: 'HS256' })
        .setSubject(userId)
        .setIssuer(ISSUER)
        .setAudience(AUDIENCE)
        .setIssuedAt()
        .setExpirationTime(expiresIn)
        .sign(key)
    },

    async verify(token) {
      try {
        const { payload } = await jwtVerify(token, key, {
          issuer: ISSUER,
          audience: AUDIENCE,
          algorithms: ['HS256'],
        })
        const role = payload.role
        if (typeof payload.sub !== 'string' || !ROLES.includes(role as Role)) return null
        return { userId: payload.sub, role: role as Role }
      } catch {
        return null
      }
    },
  }
}

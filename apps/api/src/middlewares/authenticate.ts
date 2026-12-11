import type { NextFunction, Request, RequestHandler, Response } from 'express'

import type { AuthContext, Role } from '../types/auth.js'
import { forbidden, unauthenticated } from '../utils/errors.js'
import type { TokenService } from '../utils/token.js'

/** Exige `Authorization: Bearer <token>` válido e preenche `req.auth`. */
export function authenticate(tokens: TokenService): RequestHandler {
  return async (req: Request, _res: Response, next: NextFunction) => {
    const header = req.headers.authorization
    const match = header?.match(/^Bearer ([A-Za-z0-9._-]+)$/)
    if (!match?.[1]) {
      throw unauthenticated()
    }

    const payload = await tokens.verify(match[1])
    if (!payload) {
      throw unauthenticated('Sessão inválida ou expirada. Entre novamente.')
    }

    req.auth = payload
    next()
  }
}

/**
 * Para rotas públicas que mostram algo a mais ao usuário logado.
 * Token ausente ou inválido não bloqueia: a requisição segue como anônima.
 */
export function optionalAuthenticate(tokens: TokenService): RequestHandler {
  return async (req: Request, _res: Response, next: NextFunction) => {
    const match = req.headers.authorization?.match(/^Bearer ([A-Za-z0-9._-]+)$/)
    if (match?.[1]) {
      const payload = await tokens.verify(match[1])
      if (payload) req.auth = payload
    }
    next()
  }
}

/** Exige que o usuário autenticado tenha um dos papéis. Use depois de authenticate. */
export function requireRole(...roles: Role[]): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.auth) throw unauthenticated()
    if (!roles.includes(req.auth.role)) throw forbidden()
    next()
  }
}

/** Lê o contexto de autenticação em handlers protegidos por authenticate. */
export function getAuth(req: Request): AuthContext {
  if (!req.auth) throw unauthenticated()
  return req.auth
}

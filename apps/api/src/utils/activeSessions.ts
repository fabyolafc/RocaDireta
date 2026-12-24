import type { UserRepository } from '../repositories/userRepository.js'
import type { TokenService } from './token.js'

/**
 * O JWT vale até expirar, mesmo que a conta seja excluída nesse meio-tempo.
 * Este invólucro confere, a cada requisição autenticada, se a conta ainda
 * existe (uma consulta pela chave primária); se não existir, o token vale
 * como inválido (401).
 */
export function withActiveUser(tokens: TokenService, users: Pick<UserRepository, 'findById'>): TokenService {
  return {
    sign: (payload) => tokens.sign(payload),
    async verify(token) {
      const payload = await tokens.verify(token)
      if (!payload) return null
      return (await users.findById(payload.userId)) ? payload : null
    },
  }
}

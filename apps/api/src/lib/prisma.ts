import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '@prisma/client'

/**
 * Cria o Prisma Client com o driver adapter do Postgres (obrigatório no Prisma 7).
 * Chamado só pelo server.ts: o app e os testes recebem repositórios por injeção.
 */
export function createPrismaClient(connectionString: string): PrismaClient {
  const adapter = new PrismaPg({ connectionString })
  return new PrismaClient({ adapter })
}

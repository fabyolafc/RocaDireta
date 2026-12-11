import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '@prisma/client'

/**
 * Cria o Prisma Client com o driver adapter do Postgres (obrigatório no Prisma 7).
 * Chamado só pelo server.ts: o app e os testes recebem repositórios por injeção.
 */
export function createPrismaClient(connectionString: string): PrismaClient {
  const adapter = new PrismaPg({ connectionString })
  return new PrismaClient({
    adapter,
    // O Neon gratuito hiberna o banco quando fica ocioso e leva alguns segundos
    // para acordar. Com o padrão (2 s para começar uma transação), a primeira
    // requisição depois da pausa falhava com 500. 15 s cobre o despertar.
    transactionOptions: { maxWait: 15_000, timeout: 15_000 },
  })
}

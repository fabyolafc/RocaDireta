import { Router } from 'express'

/** Quanto esperar o banco: folga para ele acordar da hibernação (Neon). */
const DATABASE_TIMEOUT_MS = 5000

function withTimeout(check: Promise<void>, ms: number): Promise<void> {
  let timer: NodeJS.Timeout | undefined
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error('tempo esgotado')), ms)
  })
  return Promise.race([check, timeout]).finally(() => clearTimeout(timer))
}

export function createHealthRouter(checkDatabase: () => Promise<void>, timeoutMs = DATABASE_TIMEOUT_MS): Router {
  const router = Router()

  // Só diz que o processo está de pé. A hospedagem chama esta rota o tempo
  // todo: consultar o banco aqui o impediria de hibernar, e uma queda dele
  // faria a hospedagem reiniciar a API à toa.
  router.get('/health', (_req, res) => {
    res.status(200).json({
      status: 'ok',
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    })
  })

  // Consulta o banco de verdade; o motivo da falha não sai na resposta.
  router.get('/health/db', async (_req, res) => {
    res.set('Cache-Control', 'no-store')
    try {
      await withTimeout(checkDatabase(), timeoutMs)
      res.json({ status: 'ok', database: 'ok' })
    } catch {
      res.status(503).json({ status: 'error', database: 'unavailable' })
    }
  })

  return router
}

import { Router } from 'express'

import { authenticate, getAuth, optionalAuthenticate, requireRole } from '../middlewares/authenticate.js'
import { idParamSchema, paginationSchema } from '../schemas/common.js'
import { producerIdParamSchema } from '../schemas/reputation.js'
import type { ProducerService } from '../services/producerService.js'
import type { TokenService } from '../utils/token.js'

/** Perfil público do produtor. Logado como comprador, diz se ele é favorito. */
export function createProducersRouter(producers: ProducerService, tokens: TokenService): Router {
  const router = Router()

  router.get('/:id', optionalAuthenticate(tokens), async (req, res) => {
    const { id } = idParamSchema.parse(req.params)
    res.json({ producer: await producers.profile(id, req.auth) })
  })

  router.get('/:id/reviews', async (req, res) => {
    const { id } = idParamSchema.parse(req.params)
    const { page, pageSize } = paginationSchema.parse(req.query)
    res.json(await producers.reviews(id, page, pageSize))
  })

  return router
}

/** Produtores salvos pelo comprador logado. */
export function createFavoritesRouter(producers: ProducerService, tokens: TokenService): Router {
  const router = Router()
  router.use(authenticate(tokens), requireRole('BUYER'))

  router.get('/', async (req, res) => {
    const { page, pageSize } = paginationSchema.parse(req.query)
    res.json(await producers.listFavorites(getAuth(req), page, pageSize))
  })

  // Idempotentes: salvar ou remover duas vezes dá o mesmo resultado.
  router.post('/:producerId', async (req, res) => {
    const { producerId } = producerIdParamSchema.parse(req.params)
    await producers.addFavorite(getAuth(req), producerId)
    res.status(204).end()
  })

  router.delete('/:producerId', async (req, res) => {
    const { producerId } = producerIdParamSchema.parse(req.params)
    await producers.removeFavorite(getAuth(req), producerId)
    res.status(204).end()
  })

  return router
}

import { Router } from 'express'

import { authenticate, getAuth, requireRole } from '../middlewares/authenticate.js'
import { idParamSchema, paginationSchema } from '../schemas/common.js'
import {
  createDemandSchema,
  createInterestSchema,
  demandSearchSchema,
  updateDemandSchema,
  updateInterestSchema,
} from '../schemas/demand.js'
import type { DemandService } from '../services/demandService.js'
import type { TokenService } from '../utils/token.js'

export function createDemandsRouter(demands: DemandService, tokens: TokenService): Router {
  const router = Router()
  const buyerOnly = requireRole('BUYER')
  const producerOnly = requireRole('PRODUCER')

  // Toda a área de demandas exige login: compradores publicam, produtores respondem.
  router.use(authenticate(tokens))

  router.get('/', async (req, res) => {
    res.json(await demands.search(demandSearchSchema.parse(req.query)))
  })

  // Precisa vir antes de "/:id".
  router.get('/mine', buyerOnly, async (req, res) => {
    const { page, pageSize } = paginationSchema.parse(req.query)
    res.json(await demands.listMine(getAuth(req), page, pageSize))
  })

  router.post('/', buyerOnly, async (req, res) => {
    const input = createDemandSchema.parse(req.body)
    res.status(201).json({ demand: await demands.create(getAuth(req), input) })
  })

  router.get('/:id', async (req, res) => {
    const { id } = idParamSchema.parse(req.params)
    res.json(await demands.getDetail(getAuth(req), id))
  })

  router.patch('/:id', buyerOnly, async (req, res) => {
    const { id } = idParamSchema.parse(req.params)
    const input = updateDemandSchema.parse(req.body)
    res.json({ demand: await demands.update(getAuth(req), id, input) })
  })

  router.delete('/:id', buyerOnly, async (req, res) => {
    const { id } = idParamSchema.parse(req.params)
    res.json({ demand: await demands.cancel(getAuth(req), id) })
  })

  router.post('/:id/interests', producerOnly, async (req, res) => {
    const { id } = idParamSchema.parse(req.params)
    const input = createInterestSchema.parse(req.body)
    res.status(201).json({ interest: await demands.submitOffer(getAuth(req), id, input) })
  })

  router.get('/:id/interests', buyerOnly, async (req, res) => {
    const { id } = idParamSchema.parse(req.params)
    res.json({ items: await demands.listOffersForDemand(getAuth(req), id) })
  })

  return router
}

export function createInterestsRouter(demands: DemandService, tokens: TokenService): Router {
  const router = Router()
  router.use(authenticate(tokens))

  router.get('/mine', requireRole('PRODUCER'), async (req, res) => {
    const { page, pageSize } = paginationSchema.parse(req.query)
    res.json(await demands.listMyOffers(getAuth(req), page, pageSize))
  })

  // Produtor (dono da oferta) ou comprador (dono da demanda); o serviço decide.
  router.patch('/:id', async (req, res) => {
    const { id } = idParamSchema.parse(req.params)
    const input = updateInterestSchema.parse(req.body)
    res.json({ interest: await demands.updateOffer(getAuth(req), id, input) })
  })

  return router
}

import { Router } from 'express'
import { z } from 'zod'

import { citiesOf } from '../domain/cities.js'
import { BRAZILIAN_STATES } from '../schemas/common.js'

const paramsSchema = z.object({
  state: z.string().toUpperCase().pipe(z.enum(BRAZILIAN_STATES, { error: 'UF inválida.' })),
})

/** Cidades de uma UF (lista do IBGE), para os selects de cidade. Público. */
export function createLocationsRouter(): Router {
  const router = Router()

  router.get('/states/:state/cities', (req, res) => {
    const { state } = paramsSchema.parse(req.params)
    res.set('Cache-Control', 'public, max-age=86400')
    res.json({ items: citiesOf(state) })
  })

  return router
}

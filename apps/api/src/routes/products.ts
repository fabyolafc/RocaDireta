import { Router } from 'express'

import {
  authenticate,
  getAuth,
  optionalAuthenticate,
  requireRole,
} from '../middlewares/authenticate.js'
import { idParamSchema, paginationSchema } from '../schemas/common.js'
import {
  createProductSchema,
  productSearchSchema,
  updateProductSchema,
} from '../schemas/product.js'
import type { ProductService } from '../services/productService.js'
import type { TokenService } from '../utils/token.js'

export function createCategoriesRouter(products: ProductService): Router {
  const router = Router()

  router.get('/', async (_req, res) => {
    res.json({ items: await products.listCategories() })
  })

  return router
}

export function createProductsRouter(products: ProductService, tokens: TokenService): Router {
  const router = Router()
  const producerOnly = [authenticate(tokens), requireRole('PRODUCER')]

  // Catálogo público.
  router.get('/', async (req, res) => {
    const filters = productSearchSchema.parse(req.query)
    res.json(await products.search(filters))
  })

  // Precisa vir antes de "/:id".
  router.get('/mine', ...producerOnly, async (req, res) => {
    const { page, pageSize } = paginationSchema.parse(req.query)
    res.json(await products.listMine(getAuth(req), page, pageSize))
  })

  router.get('/:id', optionalAuthenticate(tokens), async (req, res) => {
    const { id } = idParamSchema.parse(req.params)
    res.json({ product: await products.getVisible(id, req.auth) })
  })

  router.post('/', ...producerOnly, async (req, res) => {
    const input = createProductSchema.parse(req.body)
    res.status(201).json({ product: await products.create(getAuth(req), input) })
  })

  router.patch('/:id', ...producerOnly, async (req, res) => {
    const { id } = idParamSchema.parse(req.params)
    const input = updateProductSchema.parse(req.body)
    res.json({ product: await products.update(getAuth(req), id, input) })
  })

  router.delete('/:id', ...producerOnly, async (req, res) => {
    const { id } = idParamSchema.parse(req.params)
    res.json({ product: await products.deactivate(getAuth(req), id) })
  })

  return router
}

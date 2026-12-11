import express, { Router } from 'express'
import { z } from 'zod'

import { MAX_IMAGE_BYTES } from '../domain/imageFiles.js'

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
import { AppError } from '../utils/errors.js'
import type { TokenService } from '../utils/token.js'

const imageParamsSchema = z.object({
  id: z.uuid({ error: 'Identificador inválido.' }),
  imageId: z.uuid({ error: 'Identificador inválido.' }),
})

export function createCategoriesRouter(products: ProductService): Router {
  const router = Router()

  router.get('/', async (_req, res) => {
    res.json({ items: await products.listCategories() })
  })

  return router
}

/** Arquivos das fotos, públicos e imutáveis (cada id é uma foto que nunca muda). */
export function createImagesRouter(products: ProductService): Router {
  const router = Router()

  router.get('/:id', async (req, res) => {
    const { id } = idParamSchema.parse(req.params)
    const image = await products.getImage(id)
    res.set({
      'Content-Type': image.mimeType,
      'Cache-Control': 'public, max-age=31536000, immutable',
      // O frontend roda em outra origem; o helmet bloquearia o <img> por padrão.
      'Cross-Origin-Resource-Policy': 'cross-origin',
      'Content-Security-Policy': "default-src 'none'",
    })
    res.send(Buffer.from(image.data))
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

  // Fotos: o corpo é o próprio arquivo (Content-Type image/*), até 2 MB.
  router.post(
    '/:id/images',
    ...producerOnly,
    express.raw({ type: 'image/*', limit: MAX_IMAGE_BYTES }),
    async (req, res) => {
      const { id } = idParamSchema.parse(req.params)
      const body: unknown = req.body
      if (!Buffer.isBuffer(body) || body.length === 0) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Envie o arquivo da foto (JPEG, PNG ou WebP).')
      }
      res.status(201).json({ product: await products.addImage(getAuth(req), id, new Uint8Array(body)) })
    },
  )

  router.delete('/:id/images/:imageId', ...producerOnly, async (req, res) => {
    const { id, imageId } = imageParamsSchema.parse(req.params)
    res.json({ product: await products.removeImage(getAuth(req), id, imageId) })
  })

  router.delete('/:id', ...producerOnly, async (req, res) => {
    const { id } = idParamSchema.parse(req.params)
    res.json({ product: await products.deactivate(getAuth(req), id) })
  })

  return router
}

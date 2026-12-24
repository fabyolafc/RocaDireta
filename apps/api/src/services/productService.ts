import { requiresInspection, withCatchAllLast } from '../domain/categories.js'
import { MAX_IMAGES_PER_PRODUCT } from '../domain/imageFiles.js'
import type { ProductRepository, ProductWriteData, StoredImage } from '../repositories/productRepository.js'
import type {
  CreateProductInput,
  ProductSearchInput,
  UpdateProductInput,
} from '../schemas/product.js'
import type { AuthContext } from '../types/auth.js'
import type { CategoryView, Product } from '../types/product.js'
import { todayIso } from '../utils/date.js'
import { AppError, conflict, notFound } from '../utils/errors.js'
import { prepareImage } from './imageUpload.js'

const PRODUCT_NOT_FOUND = 'Produto não encontrado.'
const IMAGE_NOT_FOUND = 'Foto não encontrada.'

function invalidCategory(): AppError {
  return new AppError(400, 'VALIDATION_ERROR', 'Dados inválidos. Revise os campos destacados.', [
    { path: 'categoryId', message: 'Categoria inexistente ou desativada.' },
  ])
}

export const INSPECTION_REQUIRED_MESSAGE =
  'Produtos de origem animal só podem ser anunciados com registro no serviço de inspeção (SIM, SIE ou SIF). Confirme o registro para continuar.'

function inspectionRequired(): AppError {
  // A mensagem principal já explica: a lista "Meus produtos" mostra só ela.
  return new AppError(400, 'VALIDATION_ERROR', INSPECTION_REQUIRED_MESSAGE, [
    { path: 'inspectionDeclared', message: INSPECTION_REQUIRED_MESSAGE },
  ])
}

/**
 * Declaração de inspeção conforme a categoria. Em categoria de origem animal,
 * anunciar ativo exige a declaração. Fora delas os campos não se aplicam e são
 * zerados, para a página do produto não exibir um selo sem sentido.
 */
function inspectionFields(
  category: { slug: string },
  declared: boolean,
  registry: string | null,
  status: 'ACTIVE' | 'INACTIVE',
): { inspectionDeclared: boolean; inspectionRegistry: string | null } {
  if (!requiresInspection(category)) return { inspectionDeclared: false, inspectionRegistry: null }
  // Pausar (INACTIVE) continua possível sem a declaração; publicar, não.
  if (!declared && status === 'ACTIVE') throw inspectionRequired()
  return { inspectionDeclared: declared, inspectionRegistry: declared ? registry || null : null }
}


export function createProductService(products: ProductRepository) {
  /**
   * Carrega um produto que o usuário pode gerenciar. Para quem não é dono,
   * responde 404 (e não 403) para não confirmar que o ID existe.
   */
  async function findOwned(auth: AuthContext, id: string): Promise<Product> {
    const product = await products.findById(id)
    if (!product || product.producer.id !== auth.userId) throw notFound(PRODUCT_NOT_FOUND)
    return product
  }

  return {
    listCategories: async (): Promise<CategoryView[]> =>
      withCatchAllLast(await products.listActiveCategories()).map((c) => ({
        ...c,
        requiresInspection: requiresInspection(c),
      })),

    search: (filters: ProductSearchInput) => products.searchPublic(filters),

    /** Produto inativo só é visível para o próprio produtor. */
    async getVisible(id: string, viewer: AuthContext | undefined): Promise<Product> {
      const product = await products.findById(id)
      if (!product) throw notFound(PRODUCT_NOT_FOUND)
      const isOwner = viewer?.userId === product.producer.id
      if (product.status !== 'ACTIVE' && !isOwner) throw notFound(PRODUCT_NOT_FOUND)
      return product
    },

    listMine: (auth: AuthContext, page: number, pageSize: number) =>
      products.listByProducer(auth.userId, page, pageSize),

    async create(auth: AuthContext, input: CreateProductInput): Promise<Product> {
      const category = await products.findActiveCategory(input.categoryId)
      if (!category) throw invalidCategory()

      const data: ProductWriteData = {
        name: input.name,
        description: input.description || null,
        categoryId: input.categoryId,
        quantity: input.quantity,
        unit: input.unit,
        price: input.price,
        availableDate: input.availableDate ?? todayIso(),
        deliveryAvailable: input.deliveryAvailable,
        pickupAvailable: input.pickupAvailable,
        status: 'ACTIVE',
        ...inspectionFields(category, input.inspectionDeclared, input.inspectionRegistry ?? null, 'ACTIVE'),
      }
      // O produtor vem sempre do token, nunca do corpo da requisição.
      return products.create(auth.userId, data)
    },

    async update(auth: AuthContext, id: string, input: UpdateProductInput): Promise<Product> {
      const current = await findOwned(auth, id)

      let category: { slug: string } = current.category
      if (input.categoryId && input.categoryId !== current.category.id) {
        const found = await products.findActiveCategory(input.categoryId)
        if (!found) throw invalidCategory()
        category = found
      }

      const delivery = input.deliveryAvailable ?? current.deliveryAvailable
      const pickup = input.pickupAvailable ?? current.pickupAvailable
      if (!delivery && !pickup) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Dados inválidos. Revise os campos destacados.', [
          { path: 'pickupAvailable', message: 'Ofereça entrega, retirada ou as duas.' },
        ])
      }

      // A regra vale para o resultado final: categoria, declaração e status
      // depois da edição (o que não veio no corpo continua como está).
      const inspection = inspectionFields(
        category,
        input.inspectionDeclared ?? current.inspectionDeclared,
        input.inspectionRegistry !== undefined ? input.inspectionRegistry : current.inspectionRegistry,
        input.status ?? current.status,
      )

      const { description, inspectionDeclared: _d, inspectionRegistry: _r, ...rest } = input
      return products.update(id, {
        ...rest,
        ...inspection,
        ...(description !== undefined ? { description: description || null } : {}),
      })
    },

    /**
     * Foto nova: o tipo vem dos bytes (não do nome nem do Content-Type) e os
     * metadados (EXIF com GPS, por exemplo) são removidos antes de gravar.
     */
    async addImage(auth: AuthContext, productId: string, file: Uint8Array): Promise<Product> {
      await findOwned(auth, productId)
      const added = await products.addImage(productId, prepareImage(file))
      if (added === 'LIMIT') {
        throw conflict(`Cada produto pode ter até ${MAX_IMAGES_PER_PRODUCT} fotos. Remova uma para enviar outra.`)
      }
      return findOwned(auth, productId)
    },

    async removeImage(auth: AuthContext, productId: string, imageId: string): Promise<Product> {
      await findOwned(auth, productId)
      if (!(await products.removeImage(productId, imageId))) throw notFound(IMAGE_NOT_FOUND)
      return findOwned(auth, productId)
    },

    /**
     * Arquivo da foto. O id é um UUID aleatório que só aparece para quem pode
     * ver o produto; por isso a rota é pública (a tag <img> não envia o token).
     */
    async getImage(imageId: string): Promise<StoredImage> {
      const image = await products.findImage(imageId)
      if (!image) throw notFound(IMAGE_NOT_FOUND)
      return image
    },

    /** "Excluir" desativa: preserva o histórico de ofertas ligadas ao produto. */
    async deactivate(auth: AuthContext, id: string): Promise<Product> {
      const current = await findOwned(auth, id)
      if (current.status === 'INACTIVE') return current
      return products.update(id, { status: 'INACTIVE' })
    },
  }
}

export type ProductService = ReturnType<typeof createProductService>

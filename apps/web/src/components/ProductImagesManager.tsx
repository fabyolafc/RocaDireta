import { useId, useState, type ChangeEvent } from 'react'

import { useConfirm } from '../contexts/confirmContext'
import { ApiError } from '../services/httpClient'
import { productService } from '../services/productService'
import { MAX_IMAGES_PER_PRODUCT, type Product } from '../types/product'
import { ACCEPTED_IMAGE_TYPES, ImagePrepareError, prepareImage } from '../utils/image'
import { ProductPhoto } from './ProductPhoto'
import { Alert } from './ui'

/** Fotos do produto na tela de edição: envia e remove na hora. */
export function ProductImagesManager({
  product,
  onChange,
}: {
  product: Product
  onChange: (product: Product) => void
}) {
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const inputId = useId()
  const confirm = useConfirm()
  const remaining = MAX_IMAGES_PER_PRODUCT - product.images.length

  async function handleFiles(event: ChangeEvent<HTMLInputElement>) {
    const files = [...(event.target.files ?? [])].slice(0, remaining)
    event.target.value = ''
    if (files.length === 0) return
    setError(null)
    let current = product
    try {
      for (const [index, file] of files.entries()) {
        setBusy(files.length > 1 ? `Enviando foto ${index + 1} de ${files.length}…` : 'Enviando foto…')
        const blob = await prepareImage(file)
        current = (await productService.addImage(product.id, blob)).product
        onChange(current)
      }
    } catch (err) {
      setError(
        err instanceof ImagePrepareError || err instanceof ApiError
          ? err.message
          : 'Não foi possível enviar a foto. Tente de novo.',
      )
    } finally {
      setBusy(null)
    }
  }

  async function remove(imageId: string, position: number) {
    const confirmed = await confirm({
      title: `Remover a foto ${position}?`,
      description: 'Ela sai do anúncio na hora.',
      confirmLabel: 'Remover',
    })
    if (!confirmed) return
    setError(null)
    setBusy('Removendo…')
    try {
      onChange((await productService.removeImage(product.id, imageId)).product)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível remover. Tente de novo.')
    } finally {
      setBusy(null)
    }
  }

  return (
    <section aria-labelledby={`${inputId}-title`} className="flex flex-col gap-3">
      <div>
        <h2 id={`${inputId}-title`} className="text-lg font-bold text-stone-900">
          Fotos
        </h2>
        <p className="text-sm text-stone-600">
          Até {MAX_IMAGES_PER_PRODUCT} fotos. A primeira é a capa no catálogo. Fotos do celular são
          reduzidas automaticamente, e a localização gravada nelas é removida.
        </p>
      </div>

      {error && <Alert tone="error">{error}</Alert>}

      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        {product.images.map((image, index) => (
          <li key={image.id} className="relative">
            <ProductPhoto image={image} name={product.name} className="aspect-square w-full rounded-lg" />
            {index === 0 && (
              <span className="absolute left-1 top-1 rounded bg-brand-800 px-1.5 py-0.5 text-[11px] font-semibold text-white">
                Capa
              </span>
            )}
            <button
              type="button"
              onClick={() => void remove(image.id, index + 1)}
              disabled={busy !== null}
              aria-label={`Remover foto ${index + 1}`}
              className="absolute right-1 top-1 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-lg font-bold text-red-700 shadow focus-visible:outline-2 focus-visible:outline-red-700 disabled:opacity-50"
            >
              ×
            </button>
          </li>
        ))}
        {remaining > 0 && (
          <li>
            <label
              htmlFor={inputId}
              className="flex aspect-square w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-stone-300 text-center text-sm font-medium text-stone-600 hover:border-brand-700 hover:text-brand-800 focus-within:outline-2 focus-within:outline-brand-800"
            >
              <span aria-hidden="true" className="text-2xl">
                +
              </span>
              Adicionar foto
              <input
                id={inputId}
                type="file"
                accept={ACCEPTED_IMAGE_TYPES}
                multiple
                disabled={busy !== null}
                onChange={(e) => void handleFiles(e)}
                className="sr-only"
              />
            </label>
          </li>
        )}
      </ul>
      {busy && (
        <p role="status" className="text-sm text-stone-600">
          {busy}
        </p>
      )}
    </section>
  )
}

import { useEffect, useId, useRef, useState, type ChangeEvent } from 'react'

import { MAX_IMAGES_PER_PRODUCT } from '../types/product'
import { ACCEPTED_IMAGE_TYPES, ImagePrepareError, prepareImage } from '../utils/image'
import { Alert } from './ui'

/** Foto escolhida no cadastro, já preparada, aguardando o produto ser criado. */
export interface PendingPhoto {
  key: string
  blob: Blob
  previewUrl: string
}

let nextKey = 0

/**
 * Campo de fotos do formulário de cadastro. As fotos ficam só no aparelho até
 * o produto ser publicado; depois disso a página envia cada uma para a API.
 */
export function NewProductPhotos({
  photos,
  onChange,
  disabled = false,
}: {
  photos: PendingPhoto[]
  onChange: (photos: PendingPhoto[]) => void
  disabled?: boolean
}) {
  const [error, setError] = useState<string | null>(null)
  const [preparing, setPreparing] = useState(false)
  const inputId = useId()
  const remaining = MAX_IMAGES_PER_PRODUCT - photos.length

  // Libera as prévias da memória quando o formulário sai da tela.
  const photosRef = useRef(photos)
  useEffect(() => {
    photosRef.current = photos
  })
  useEffect(() => () => photosRef.current.forEach((p) => URL.revokeObjectURL(p.previewUrl)), [])

  async function handleFiles(event: ChangeEvent<HTMLInputElement>) {
    const files = [...(event.target.files ?? [])]
    event.target.value = ''
    if (files.length === 0) return
    setError(null)
    if (files.length > remaining) {
      setError(`Cada produto pode ter até ${MAX_IMAGES_PER_PRODUCT} fotos. Só as primeiras foram adicionadas.`)
    }
    setPreparing(true)
    const added: PendingPhoto[] = []
    for (const file of files.slice(0, remaining)) {
      try {
        const blob = await prepareImage(file)
        added.push({ key: `foto-${++nextKey}`, blob, previewUrl: URL.createObjectURL(blob) })
      } catch (err) {
        setError(err instanceof ImagePrepareError ? err.message : 'Não foi possível preparar a foto.')
      }
    }
    setPreparing(false)
    if (added.length > 0) onChange([...photos, ...added])
  }

  function remove(key: string) {
    const photo = photos.find((p) => p.key === key)
    if (photo) URL.revokeObjectURL(photo.previewUrl)
    onChange(photos.filter((p) => p.key !== key))
  }

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-sm font-medium text-stone-800">Fotos do produto (opcional)</legend>
      <p className="text-sm text-stone-600">
        Até {MAX_IMAGES_PER_PRODUCT} fotos. A primeira é a capa. Fotos do celular são reduzidas
        automaticamente, e a localização gravada nelas é removida.
      </p>

      {error && <Alert tone="error">{error}</Alert>}

      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        {photos.map((photo, index) => (
          <li key={photo.key} className="relative">
            <img
              src={photo.previewUrl}
              alt={`Foto ${index + 1} escolhida`}
              className="aspect-square w-full rounded-lg bg-stone-100 object-cover"
            />
            {index === 0 && (
              <span className="absolute left-1 top-1 rounded bg-brand-800 px-1.5 py-0.5 text-[11px] font-semibold text-white">
                Capa
              </span>
            )}
            <button
              type="button"
              onClick={() => remove(photo.key)}
              disabled={disabled}
              aria-label={`Tirar foto ${index + 1}`}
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
                disabled={disabled || preparing}
                onChange={(e) => void handleFiles(e)}
                className="sr-only"
              />
            </label>
          </li>
        )}
      </ul>
      {preparing && (
        <p role="status" className="text-sm text-stone-600">
          Preparando fotos…
        </p>
      )}
    </fieldset>
  )
}

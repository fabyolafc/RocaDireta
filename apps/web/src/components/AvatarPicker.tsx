import { useId, useState, type ChangeEvent } from 'react'

import { ACCEPTED_IMAGE_TYPES, ImagePrepareError, prepareImage } from '../utils/image'
import { Alert } from './ui'

/**
 * Escolha da foto de perfil: prévia redonda, "Escolher foto"/"Trocar foto" e,
 * se houver foto, "Remover". A foto é preparada no aparelho (rotação, tamanho
 * e sem GPS) antes de ir para `onSelect`; a API confere tudo de novo.
 */
export function AvatarPicker({
  previewUrl,
  name,
  onSelect,
  onRemove,
  busy = false,
  error = null,
  hint = 'Opcional. JPEG, PNG ou WebP.',
}: {
  previewUrl: string | null
  name: string
  onSelect: (photo: Blob) => void
  onRemove?: () => void
  busy?: boolean
  error?: string | null
  hint?: string
}) {
  const inputId = useId()
  const [prepareError, setPrepareError] = useState<string | null>(null)
  const [preparing, setPreparing] = useState(false)
  const shownError = prepareError ?? error
  const disabled = busy || preparing

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setPrepareError(null)
    setPreparing(true)
    try {
      onSelect(await prepareImage(file))
    } catch (err) {
      setPrepareError(err instanceof ImagePrepareError ? err.message : 'Não foi possível preparar a foto.')
    } finally {
      setPreparing(false)
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-4">
        {previewUrl ? (
          <img
            src={previewUrl}
            alt="Sua foto de perfil"
            className="size-20 shrink-0 rounded-full bg-stone-100 object-cover ring-4 ring-green-50"
          />
        ) : (
          <span
            aria-hidden="true"
            className="flex size-20 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-green-700 to-emerald-500 text-3xl font-bold text-white ring-4 ring-green-50"
          >
            {name.trim().charAt(0).toUpperCase() || '📷'}
          </span>
        )}
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap gap-2">
            {/* O label é o botão: abre o seletor de arquivos e funciona por teclado pelo input. */}
            <label
              htmlFor={inputId}
              className={`inline-flex cursor-pointer items-center rounded-xl border border-stone-300 bg-white px-4 py-2 text-sm font-semibold text-stone-800 shadow-sm transition hover:bg-stone-50 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-green-700 ${
                disabled ? 'pointer-events-none opacity-60' : ''
              }`}
            >
              {preparing || busy ? 'Enviando…' : previewUrl ? 'Trocar foto' : 'Escolher foto'}
              <input
                id={inputId}
                type="file"
                accept={ACCEPTED_IMAGE_TYPES}
                className="sr-only"
                disabled={disabled}
                onChange={handleFile}
              />
            </label>
            {previewUrl && onRemove && (
              <button
                type="button"
                onClick={onRemove}
                disabled={disabled}
                className="rounded-xl px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
              >
                Remover
              </button>
            )}
          </div>
          <p className="text-xs text-stone-500">{hint}</p>
        </div>
      </div>
      {shownError && <Alert tone="error">{shownError}</Alert>}
    </div>
  )
}

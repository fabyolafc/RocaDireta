import { authService } from '../services/authService'

/**
 * Foto de perfil redonda ou, sem foto, a inicial do nome sobre um degradê
 * verde. O tamanho vem da className (ex.: "size-12 text-lg").
 */
export function UserAvatar({
  avatarId,
  name,
  className = 'size-8 text-sm',
}: {
  avatarId: string | null
  name: string
  className?: string
}) {
  if (avatarId) {
    return (
      <img
        src={authService.avatarUrl(avatarId)}
        alt=""
        aria-hidden="true"
        loading="lazy"
        decoding="async"
        className={`shrink-0 rounded-full bg-stone-100 object-cover ${className}`}
      />
    )
  }
  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-green-700 to-emerald-500 font-bold text-white ${className}`}
    >
      {name.trim().charAt(0).toUpperCase() || '?'}
    </span>
  )
}

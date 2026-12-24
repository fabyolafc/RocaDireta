/**
 * Emoji de cada categoria, a partir do nome do ícone gravado no banco
 * (`Category.icon`). Emoji não precisa de download nem de biblioteca de
 * ícones; ícone desconhecido cai no broto.
 */
const ICON_EMOJI: Record<string, string> = {
  sprout: '🌿',
  apple: '🍎',
  wheat: '🌾',
  leaf: '🥬',
  milk: '🧀',
  carrot: '🥕',
  droplet: '🍯',
  egg: '🥚',
  package: '🫙',
  puzzle: '🧩',
  meat: '🍗',
  fish: '🐟',
}

export function categoryEmoji(icon: string | null | undefined): string {
  return (icon && ICON_EMOJI[icon]) || '🌱'
}

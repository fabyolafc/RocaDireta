export interface ConversationInfo {
  id: string
  myRole: 'BUYER' | 'PRODUCER'
  product: { id: string; name: string; coverImageId: string | null }
  /** A outra parte, só com o mínimo: primeiro nome, propriedade e cidade. */
  other: { firstName: string; farmName: string | null; city: string | null; state: string | null }
  updatedAt: string
}

export interface ConversationSummary extends ConversationInfo {
  lastMessage: { preview: string; fromMe: boolean; createdAt: string } | null
  unreadMessages: number
}

/** Como a outra parte aparece: "Ana · Sítio Boa Vista" ou "Restaurante (Campinas–SP)". */
export function otherPartyLabel(other: ConversationInfo['other']): string {
  if (other.farmName) return `${other.firstName} · ${other.farmName}`
  if (other.city && other.state) return `${other.firstName} (${other.city}–${other.state})`
  return other.firstName
}

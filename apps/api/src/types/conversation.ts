/** Conversa como o repositório devolve (uso interno: tem ids e nomes completos). */
export interface ConversationRecord {
  id: string
  productId: string
  buyerId: string
  producerId: string
  productName: string
  productCoverId: string | null
  buyerName: string
  buyerCity: string
  buyerState: string
  producerName: string
  farmName: string | null
  createdAt: Date
  updatedAt: Date
}

export interface ConversationSummaryRecord extends ConversationRecord {
  lastMessage: { content: string; senderId: string; createdAt: Date } | null
}

/** Conversa como a API devolve a uma das partes. */
export interface Conversation {
  id: string
  myRole: 'BUYER' | 'PRODUCER'
  product: { id: string; name: string; coverImageId: string | null }
  /** A outra parte, só com o mínimo: primeiro nome, propriedade e cidade. */
  other: { firstName: string; farmName: string | null; city: string | null; state: string | null }
  updatedAt: Date
}

export interface ConversationSummary extends Conversation {
  lastMessage: { preview: string; fromMe: boolean; createdAt: Date } | null
  unreadMessages: number
}

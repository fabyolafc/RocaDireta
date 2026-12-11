export interface MessageRecord {
  id: string
  orderId: string
  senderId: string
  content: string
  readAt: Date | null
  createdAt: Date
}

/** Mensagem como a API devolve a uma das partes: sem ids de usuário. */
export interface Message {
  id: string
  content: string
  /** true quando quem está vendo foi quem enviou. */
  fromMe: boolean
  senderRole: 'BUYER' | 'PRODUCER'
  /** Quando o destinatário leu (só faz sentido nas mensagens enviadas por mim). */
  readAt: Date | null
  createdAt: Date
}

export interface Conversation {
  items: Message[]
  /** false quando o pedido foi recusado ou cancelado: o chat fica só para leitura. */
  canSend: boolean
}

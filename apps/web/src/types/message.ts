export interface ChatMessage {
  id: string
  content: string
  fromMe: boolean
  senderRole: 'BUYER' | 'PRODUCER'
  /** Quando a outra parte leu (relevante nas mensagens que eu enviei). */
  readAt: string | null
  editedAt: string | null
  /** Apagada pelo autor: `content` traz só o aviso. */
  deleted: boolean
  createdAt: string
}

export interface Conversation {
  items: ChatMessage[]
  /** false quando o pedido foi recusado ou cancelado. */
  canSend: boolean
}

export const MESSAGE_MAX_LENGTH = 2000

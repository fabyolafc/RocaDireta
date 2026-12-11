import type { ChatMessage, Conversation } from '../types/message'
import { httpClient } from './httpClient'

const enc = encodeURIComponent

export const messageService = {
  /** Abrir a conversa marca como lidas as mensagens recebidas. */
  list: (orderId: string) => httpClient.get<Conversation>(`/orders/${enc(orderId)}/messages`),

  send: (orderId: string, content: string) =>
    httpClient.post<{ message: ChatMessage }>(`/orders/${enc(orderId)}/messages`, { content }),

  unreadTotal: () => httpClient.get<{ total: number }>('/orders/unread'),
}

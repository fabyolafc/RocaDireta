import type { ChatMessage, Conversation } from '../types/message'
import { httpClient } from './httpClient'

const enc = encodeURIComponent

export const messageService = {
  /** Abrir a conversa marca como lidas as mensagens recebidas. */
  list: (orderId: string) => httpClient.get<Conversation>(`/orders/${enc(orderId)}/messages`),

  send: (orderId: string, content: string) =>
    httpClient.post<{ message: ChatMessage }>(`/orders/${enc(orderId)}/messages`, { content }),

  edit: (id: string, messageId: string, content: string) =>
    httpClient.patch<{ message: ChatMessage }>(`/orders/${enc(id)}/messages/${enc(messageId)}`, { content }),

  remove: (id: string, messageId: string) =>
    httpClient.delete<{ message: ChatMessage }>(`/orders/${enc(id)}/messages/${enc(messageId)}`),

  unreadTotal: () => httpClient.get<{ total: number }>('/orders/unread'),
}

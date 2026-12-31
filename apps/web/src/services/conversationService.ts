import type { ConversationInfo, ConversationSummary } from '../types/conversation'
import type { ChatMessage, Conversation } from '../types/message'
import type { Page } from '../types/product'
import { httpClient } from './httpClient'

const enc = encodeURIComponent

export const conversationService = {
  /** Comprador abre (ou retoma) a conversa sobre um produto. */
  open: (productId: string) => httpClient.post<{ conversation: ConversationInfo }>('/conversations', { productId }),

  list: (page: number) => httpClient.get<Page<ConversationSummary>>(`/conversations?page=${page}`),

  get: (id: string) => httpClient.get<{ conversation: ConversationInfo }>(`/conversations/${enc(id)}`),

  messages: (id: string) => httpClient.get<Conversation>(`/conversations/${enc(id)}/messages`),

  send: (id: string, content: string) =>
    httpClient.post<{ message: ChatMessage }>(`/conversations/${enc(id)}/messages`, { content }),

  edit: (id: string, messageId: string, content: string) =>
    httpClient.patch<{ message: ChatMessage }>(`/conversations/${enc(id)}/messages/${enc(messageId)}`, { content }),

  remove: (id: string, messageId: string) =>
    httpClient.delete<{ message: ChatMessage }>(`/conversations/${enc(id)}/messages/${enc(messageId)}`),

  unreadTotal: () => httpClient.get<{ total: number }>('/conversations/unread'),
}

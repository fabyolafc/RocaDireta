import type { ConversationInfo, ConversationSummary } from '../types/conversation'
import type { ChatMessage, Conversation } from '../types/message'
import { httpClient } from './httpClient'

const enc = encodeURIComponent

export const conversationService = {
  /** Comprador abre (ou retoma) a conversa sobre um produto. */
  open: (productId: string) => httpClient.post<{ conversation: ConversationInfo }>('/conversations', { productId }),

  list: () => httpClient.get<{ items: ConversationSummary[] }>('/conversations'),

  get: (id: string) => httpClient.get<{ conversation: ConversationInfo }>(`/conversations/${enc(id)}`),

  messages: (id: string) => httpClient.get<Conversation>(`/conversations/${enc(id)}/messages`),

  send: (id: string, content: string) =>
    httpClient.post<{ message: ChatMessage }>(`/conversations/${enc(id)}/messages`, { content }),

  unreadTotal: () => httpClient.get<{ total: number }>('/conversations/unread'),
}

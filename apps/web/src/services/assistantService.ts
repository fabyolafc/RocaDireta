import type { AssistantAnswer } from '../types/assistant'
import { httpClient } from './httpClient'

export const assistantService = {
  status: () => httpClient.get<{ disponivel: boolean }>('/assistant/status'),
  ask: (mensagem: string) => httpClient.post<AssistantAnswer>('/assistant', { mensagem }),
}

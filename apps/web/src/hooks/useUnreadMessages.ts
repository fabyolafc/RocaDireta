import { useState } from 'react'

import { conversationService } from '../services/conversationService'
import { messageService } from '../services/messageService'
import { usePolling } from './usePolling'

export interface UnreadCounts {
  /** Mensagens não lidas nos chats de pedidos. */
  orders: number
  /** Mensagens não lidas nas conversas sobre produtos. */
  conversations: number
}

const NONE: UnreadCounts = { orders: 0, conversations: 0 }

/** Não lidas para o menu, atualizadas a cada 30 s. */
export function useUnreadMessages(enabled: boolean): UnreadCounts {
  const [counts, setCounts] = useState<UnreadCounts>(NONE)
  usePolling(
    () => {
      Promise.all([messageService.unreadTotal(), conversationService.unreadTotal()])
        .then(([orders, conversations]) => setCounts({ orders: orders.total, conversations: conversations.total }))
        .catch(() => undefined) // o contador é só um aviso: falha silenciosa
    },
    30_000,
    'unread',
    enabled,
  )
  return enabled ? counts : NONE
}

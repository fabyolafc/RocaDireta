import { useState } from 'react'

import { messageService } from '../services/messageService'
import { usePolling } from './usePolling'

/** Total de mensagens não lidas, atualizado a cada 30 s (para o menu). */
export function useUnreadMessages(enabled: boolean): number {
  const [total, setTotal] = useState(0)
  usePolling(
    () => {
      messageService
        .unreadTotal()
        .then((res) => setTotal(res.total))
        .catch(() => undefined) // o contador é só um aviso: falha silenciosa
    },
    30_000,
    'unread',
    enabled,
  )
  return enabled ? total : 0
}

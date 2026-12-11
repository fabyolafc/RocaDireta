import { useEffect, useRef } from 'react'

/**
 * Chama `fn` agora e a cada `intervalMs`, só enquanto a aba estiver visível
 * (economiza dados no celular). Ao voltar para a aba, atualiza na hora.
 * No MVP o chat usa polling; WebSocket fica para quando houver necessidade.
 */
export function usePolling(fn: () => void, intervalMs: number, key: string, enabled = true) {
  const fnRef = useRef(fn)

  useEffect(() => {
    fnRef.current = fn
  })

  useEffect(() => {
    if (!enabled) return
    const tick = () => {
      if (document.visibilityState === 'visible') fnRef.current()
    }
    fnRef.current()
    const timer = window.setInterval(tick, intervalMs)
    document.addEventListener('visibilitychange', tick)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [intervalMs, key, enabled])
}

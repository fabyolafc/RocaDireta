import { useEffect, useState } from 'react'

/** Verdadeiro quando o carregamento passa de `delayMs`. Use dentro do componente de "carregando". */
export function useSlowNotice(delayMs = 6000): boolean {
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), delayMs)
    return () => clearTimeout(timer)
  }, [delayMs])
  return slow
}

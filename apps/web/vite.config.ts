import { readFileSync } from 'node:fs'

import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const PRODUCTION_API = 'https://rocadireta.onrender.com'

interface VercelConfig {
  headers: { headers: { key: string; value: string }[] }[]
}

/**
 * Os cabeçalhos de segurança de produção (vercel.json) valem também no
 * `vite preview`, usado pelos testes e2e: se a CSP bloquear algo que o site
 * usa, o teste quebra aqui, não no ar. Só a origem da API muda.
 */
function securityHeaders(): Record<string, string> {
  const config = JSON.parse(readFileSync(new URL('./vercel.json', import.meta.url), 'utf8')) as VercelConfig
  const api = process.env.VITE_API_URL ?? 'http://localhost:3333'
  return Object.fromEntries(
    config.headers.flatMap((rule) => rule.headers.map(({ key, value }) => [key, value.replaceAll(PRODUCTION_API, api)])),
  )
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
  },
  preview: {
    headers: securityHeaders(),
  },
})

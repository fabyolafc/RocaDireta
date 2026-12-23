import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import dotenv from 'dotenv'
import { z } from 'zod'

import { AI_PROVIDERS } from '../ai/provider.js'
import { parseSender } from '../mail/brevoMailer.js'

// O .env fica na raiz do monorepo. Este arquivo está em apps/api/src/utils
// (ou apps/api/dist/utils após o build): quatro níveis acima é a raiz.
// Em testes o .env real é ignorado, e as variáveis vêm do vitest.config.ts.
// Em produção as variáveis vêm da plataforma; a ausência do arquivo é normal.
if (process.env.NODE_ENV !== 'test') {
  const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..')
  dotenv.config({ path: resolve(rootDir, '.env'), quiet: true })
}

const optionalText = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.string().trim().optional(),
)

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3333),
  // Proxies na frente da API (Render, Railway etc.: 1). Ver AppDeps.trustProxy.
  TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(0),
  WEB_ORIGIN: z.url().default('http://localhost:5173'),
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(32, 'deve ter pelo menos 32 caracteres'),
  // Formato aceito pelo jose: número + unidade (s, m, h, d). Ex.: 15m, 8h.
  JWT_EXPIRES_IN: z
    .string()
    .regex(/^\d+[smhd]$/, 'use número + s|m|h|d, ex.: 8h')
    .default('8h'),

  // IA é opcional: sem provedor, modelo e chave o assistente fica desligado
  // e o resto da API funciona normalmente. Linha vazia no .env vale como ausente.
  AI_PROVIDER: optionalText.pipe(z.enum(AI_PROVIDERS).optional()),
  AI_MODEL: optionalText,
  AI_API_KEY: optionalText,
  AI_TIMEOUT_MS: z.coerce.number().int().min(1000).max(120000).default(30000),
  AI_EFFORT: optionalText.pipe(z.enum(['low', 'medium', 'high']).default('low')),

  // E-mail (redefinição de senha) é opcional. Com BREVO_API_KEY, o envio usa a
  // API HTTP do Brevo (porta 443; a Render gratuita bloqueia SMTP). Senão, SMTP.
  // Sem nenhum dos dois, em desenvolvimento o link aparece no terminal; em
  // produção a recuperação responde 503.
  BREVO_API_KEY: optionalText,
  SMTP_HOST: optionalText,
  SMTP_PORT: z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    z.coerce.number().int().min(1).max(65535).default(465),
  ),
  SMTP_USER: optionalText,
  SMTP_PASSWORD: optionalText,
  MAIL_FROM: optionalText,
}).superRefine((data, ctx) => {
  // Com Brevo, o remetente é obrigatório e precisa ser um e-mail válido.
  if (data.BREVO_API_KEY) {
    if (!data.MAIL_FROM) ctx.addIssue({ code: 'custom', path: ['MAIL_FROM'], message: 'obrigatória quando BREVO_API_KEY está definida' })
    else if (!parseSender(data.MAIL_FROM)) ctx.addIssue({ code: 'custom', path: ['MAIL_FROM'], message: 'use "Nome <email@dominio>" ou "email@dominio"' })
  }
  // Com SMTP_HOST, o resto do SMTP é obrigatório (falha cedo e com nome claro).
  if (!data.SMTP_HOST) return
  for (const key of ['SMTP_USER', 'SMTP_PASSWORD', 'MAIL_FROM'] as const) {
    if (!data[key]) ctx.addIssue({ code: 'custom', path: [key], message: 'obrigatória quando SMTP_HOST está definida' })
  }
})

const parsed = envSchema.safeParse(process.env)

if (!parsed.success) {
  // Só os nomes e o motivo: nunca o valor, que pode ser um segredo.
  const problems = parsed.error.issues
    .map((issue) => `${issue.path.join('.')} (${issue.message})`)
    .join(', ')
  // eslint-disable-next-line no-console
  console.error(`Configuração inválida de ambiente. Variáveis com problema: ${problems}`)
  process.exit(1)
}

export const env = parsed.data

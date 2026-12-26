import { defineConfig } from 'vitest/config'

/**
 * Testes que precisam de um PostgreSQL de verdade (`npm run test:db`), com as
 * migrations já aplicadas. O endereço vem de TEST_DATABASE_URL, nunca do .env:
 * assim eles não tocam no banco de desenvolvimento nem no de produção.
 */
export default defineConfig({
  test: {
    include: ['test/db/**/*.dbtest.ts'],
    env: {
      NODE_ENV: 'test',
      JWT_SECRET: 'test-secret-with-at-least-32-characters!!',
    },
  },
})

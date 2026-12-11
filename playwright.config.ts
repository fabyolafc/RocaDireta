import { defineConfig } from '@playwright/test'

/**
 * Testes ponta a ponta: navegador real contra o frontend (Vite) e a API real
 * rodando com repositórios em memória e LLM roteirizado (apps/api/test/e2eServer.ts).
 * Portas próprias (5175 e 3334) para não colidir com o ambiente de desenvolvimento.
 * Usa o Google Chrome instalado na máquina (channel "chrome"): nada a baixar.
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  expect: { timeout: 8_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://localhost:5175',
    channel: 'chrome',
    locale: 'pt-BR',
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: 'npm run e2e:server -w api',
      url: 'http://localhost:3334/health',
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
    {
      // Build de produção apontando para a API de e2e, servido pelo vite preview
      // (o Vite não permite um segundo "vite dev" do mesmo projeto).
      command:
        'npm exec -w web -- vite build --outDir dist-e2e --emptyOutDir && npm exec -w web -- vite preview --outDir dist-e2e --port 5175 --strictPort',
      url: 'http://localhost:5175',
      env: { VITE_API_URL: 'http://localhost:3334' },
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
  ],
})

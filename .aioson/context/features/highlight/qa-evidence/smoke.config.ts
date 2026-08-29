import { defineConfig, devices } from '@playwright/test';

/**
 * Smoke do destaque contra o `pnpm dev` que ja esta no ar: NAO sobe servidor
 * nenhum. Ajuste o `baseURL` para a porta que o Play (ou o `pnpm dev`) alocou.
 */
export default defineConfig({
  testDir: '.',
  outputDir: './out',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  timeout: 90_000,
  use: {
    baseURL: 'http://127.0.0.1:5312',
    trace: 'off'
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }]
});

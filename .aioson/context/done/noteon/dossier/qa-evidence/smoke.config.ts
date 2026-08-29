import { defineConfig, devices } from '@playwright/test';

// Config do smoke independente do QA: NAO sobe servidor nenhum. Aponta para o
// `pnpm dev` que ja esta no ar, com AIOSON_APP_DIR = raiz do app (data/noteon.db).
export default defineConfig({
  testDir: '.',
  outputDir: './out',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  timeout: 90_000,
  use: {
    baseURL: 'http://127.0.0.1:5262',
    trace: 'off'
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }]
});

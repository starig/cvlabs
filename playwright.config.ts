import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.spec.ts',
  workers: 2,
  use: { baseURL: 'http://127.0.0.1:4173', acceptDownloads: true },
  webServer: [
    { command: 'node --import tsx tests/providers.ts', url: 'http://127.0.0.1:4182', timeout: 180000 },
    { command: 'npm run preview -- --host 127.0.0.1 --strictPort', url: 'http://127.0.0.1:4173' },
  ],
  projects: ['chromium', 'webkit'].map((name) => ({
    name,
    use: { browserName: name as 'chromium' | 'webkit' },
  })),
})

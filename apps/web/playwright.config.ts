import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  use: { baseURL: 'http://127.0.0.1:4410', headless: true },
  webServer: {
    command: 'pnpm exec next start -p 4410 -H 127.0.0.1',
    url: 'http://127.0.0.1:4410',
    reuseExistingServer: false,
  },
});

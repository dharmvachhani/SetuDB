import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  workers: 1,
  use: { baseURL: 'http://127.0.0.1:4410', headless: true },
  webServer: [
    {
      command: 'node test/fixture.mjs',
      cwd: '../api',
      url: 'http://127.0.0.1:4000/api/health',
      reuseExistingServer: false,
      env: {
        NODE_ENV: 'test',
        PORT: '4000',
        HOST: '127.0.0.1',
        DATABASE_PATH: ':memory:',
        CONNECTION_KEY: 'ab'.repeat(32),
        CONNECTION_SQLITE_DIR: './test-results/connection-fixture',
        AUTH_ORIGIN: 'http://127.0.0.1:4410',
        AUTH_SECRET: 'test-only-auth-secret-'.repeat(4),
        BOOTSTRAP_TOKEN: 'test-only-setup-token-'.repeat(4),
      },
    },
    {
      command: 'pnpm exec next dev --webpack -p 4410 -H 127.0.0.1',
      url: 'http://127.0.0.1:4410',
      reuseExistingServer: false,
    },
  ],
});

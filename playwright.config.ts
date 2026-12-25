import { existsSync } from 'node:fs';

import { defineConfig, devices } from '@playwright/test';

import { getTestDatabaseUrl } from './src/test/database/test-database';

const ENVIRONMENT_FILE = '.env';
const SITE_URL = 'http://localhost:3100';
const CLOSED_ADDRESS = 'http://127.0.0.1:9';

if (existsSync(ENVIRONMENT_FILE)) process.loadEnvFile(ENVIRONMENT_FILE);

if (/^[a-z]+_live_/.test(process.env.STRIPE_SECRET_KEY ?? ''))
  throw new Error('The browser tests only run with the test keys of Stripe');

export default defineConfig({
  testDir: './e2e',
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  timeout: 120_000,
  expect: { timeout: 15_000 },
  reporter: process.env.CI ? [['github'], ['list'], ['html']] : 'list',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: SITE_URL,
    trace: 'on-first-retry',
  },
  webServer: {
    command: 'npm run build && npm run start -- -p 3100',
    url: `${SITE_URL}/en/login`,
    reuseExistingServer: false,
    timeout: 300_000,
    stdout: 'pipe',
    env: {
      DATABASE_URL: getTestDatabaseUrl(),
      RESEND_BASE_URL: CLOSED_ADDRESS,
      ALERT_EMAIL: '',
    },
  },
});

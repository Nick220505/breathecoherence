import { resolve } from 'node:path';

import {
  defineConfig,
  devices,
  type PlaywrightTestConfig,
} from '@playwright/test';

import { getTestDatabaseUrl } from '../src/test/database/test-database';
import { SERVER_COVERAGE_FOLDER } from './coverage/options';
import { SITE_URL, testCredentials } from './services/settings';

const NEXT = 'node_modules/next/dist/bin/next';
/** One store answers every test, so more of them at once only make it slow. */
const LOCAL_WORKERS = 8;

interface ConfigOptions {
  isCoverageRun: boolean;
}

export function createConfig({
  isCoverageRun,
}: ConfigOptions): PlaywrightTestConfig {
  if (isCoverageRun) process.env.E2E_COVERAGE = '1';

  return defineConfig({
    testDir: '.',
    projects: [
      { name: 'setup', testMatch: 'e2e/setup/*.setup.ts' },
      {
        name: 'store',
        testMatch: 'e2e/**/*.spec.ts',
        dependencies: ['setup'],
      },
    ],
    fullyParallel: true,
    forbidOnly: Boolean(process.env.CI),
    retries: process.env.CI ? 1 : 0,
    workers: process.env.CI ? undefined : LOCAL_WORKERS,
    timeout: 60_000,
    expect: { timeout: 10_000 },
    reporter: process.env.CI ? [['github'], ['list'], ['html']] : 'list',
    globalTeardown: isCoverageRun ? './e2e/coverage/report.ts' : undefined,
    use: {
      ...devices['Desktop Chrome'],
      baseURL: SITE_URL,
      contextOptions: { reducedMotion: 'reduce' },
      trace: 'on-first-retry',
    },
    webServer: {
      command: `node ${NEXT} build && node --import ./e2e/services/start.ts ${NEXT} start -p 3100`,
      url: `${SITE_URL}/en/login`,
      reuseExistingServer: !process.env.CI && !isCoverageRun,
      timeout: 300_000,
      stdout: 'pipe',
      env: {
        ...testCredentials,
        DATABASE_URL: getTestDatabaseUrl(),
        ...(isCoverageRun && {
          E2E_COVERAGE: '1',
          NODE_V8_COVERAGE: resolve(SERVER_COVERAGE_FOLDER),
        }),
      },
    },
  });
}

import path from 'node:path';

import { defineConfig } from 'vitest/config';

import { getTestDatabaseUrl } from './src/test/database/test-database';

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  test: {
    name: 'database',
    environment: 'node',
    include: ['src/**/*.database.test.ts'],
    server: { deps: { inline: ['next-intl'] } },
    globalSetup: ['./src/test/database/global-setup.ts'],
    fileParallelism: false,
    env: { DATABASE_URL: getTestDatabaseUrl() },
  },
});

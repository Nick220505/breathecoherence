import path from 'node:path';

import { defineConfig } from 'vitest/config';

const LOCAL_HOSTS = ['127.0.0.1', 'localhost'];
const TEST_DATABASE_SUFFIX = '_test';

const databaseUrl =
  process.env.TEST_DATABASE_URL ??
  'postgresql://postgres:postgres@127.0.0.1:5432/breathecoherence_test';
const { hostname, pathname } = new URL(databaseUrl);

if (
  !LOCAL_HOSTS.includes(hostname) ||
  !pathname.endsWith(TEST_DATABASE_SUFFIX)
) {
  throw new Error(
    `The database tests erase every table, so TEST_DATABASE_URL must be a local database whose name ends in "${TEST_DATABASE_SUFFIX}"`,
  );
}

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
    env: { DATABASE_URL: databaseUrl },
  },
});

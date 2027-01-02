import path from 'node:path';

import { defineConfig } from 'vitest/config';

const MINIMUM_COVERAGE = {
  statements: 80,
  branches: 80,
  functions: 80,
  lines: 80,
};

/** A shard runs half of the tests, so only the merged report has a minimum. */
const isShard = process.argv.some((argument) => argument.startsWith('--shard'));

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  test: {
    env: {
      RESEND_API_KEY: 'test_resend_api_key',
      EMAIL_FROM: 'test@example.com',
      DATABASE_URL: 'postgres://test:test@127.0.0.1:5432/test',
      DEEPL_API_KEY: 'test_deepl_api_key',
    },
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        'src/test/**',
        'src/drizzle/**',
        '**/*.test.{ts,tsx}',
        '**/{types,schema}.ts',
        '**/*.d.ts',
      ],
      thresholds: isShard ? undefined : MINIMUM_COVERAGE,
    },
    projects: [
      {
        test: {
          name: 'unit',
          environment: 'node',
          include: [
            'src/features/**/*.test.ts',
            'src/lib/**/*.test.ts',
            'src/app/**/*.test.ts',
            'src/test/**/*.test.ts',
            'src/{proxy,instrumentation,instrumentation-client}.test.ts',
          ],
          exclude: ['**/*.database.test.ts', 'src/app/api/**'],
          server: { deps: { inline: ['next-intl'] } },
        },
      },
      {
        test: {
          name: 'integration',
          environment: 'node',
          include: ['src/app/api/**/*.test.ts'],
        },
      },
      {
        test: {
          name: 'component',
          environment: 'jsdom',
          setupFiles: ['./vitest.setup.ts'],
          include: [
            'src/app/**/*.test.tsx',
            'src/components/**/*.test.tsx',
            'src/features/**/*.test.tsx',
          ],
        },
      },
      {
        test: {
          name: 'static',
          environment: 'node',
          include: [
            'src/i18n/**/*.test.ts',
            'src/messages/**/*.test.ts',
            'eslint-rules/**/*.test.ts',
            'docs/**/*.test.ts',
          ],
          server: { deps: { inline: ['next-intl'] } },
        },
      },
    ],
  },
});

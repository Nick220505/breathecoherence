import path from 'node:path';

import { defineConfig } from 'vitest/config';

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
      include: ['src/features/**/*', 'src/app/**/*'],
      exclude: ['**/*.test.ts', '**/*.test.tsx', '**/types.ts', '**/schema.ts'],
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
            'src/proxy.test.ts',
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
          include: ['src/app/**/*.test.tsx', 'src/components/**/*.test.tsx'],
        },
      },
      {
        test: {
          name: 'static',
          environment: 'node',
          include: [
            'src/messages/**/*.test.ts',
            'eslint-rules/**/*.test.ts',
            'docs/**/*.test.ts',
          ],
        },
      },
    ],
  },
});

import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { defineConfig } from 'vitest/config';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  test: {
    env: {
      RESEND_API_KEY: 'test_resend_api_key',
      EMAIL_FROM: 'test@example.com',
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
          isolate: false,
          environment: 'node',
          include: ['src/features/**/*.test.ts', 'src/lib/**/*.test.ts'],
          exclude: ['node_modules'],
        },
      },
      {
        test: {
          name: 'integration',
          isolate: false,
          environment: 'node',
          include: ['src/app/api/**/*.test.ts'],
          exclude: ['node_modules'],
        },
      },
      {
        test: {
          name: 'component',
          isolate: false,
          environment: 'jsdom',
          include: ['src/app/**/*.test.tsx', 'src/components/**/*.test.tsx'],
          exclude: ['node_modules'],
        },
      },
      {
        test: {
          name: 'static',
          isolate: false,
          environment: 'node',
          include: [
            'src/messages/**/*.test.ts',
            'eslint-rules/**/*.test.ts',
            'docs/**/*.test.ts',
          ],
          exclude: ['node_modules'],
        },
      },
    ],
  },
});

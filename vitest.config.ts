import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@/lib/drizzle': path.resolve(__dirname, './src/lib/drizzle.test'),
    },
  },
  test: {
    env: {
      RESEND_API_KEY: 'test_resend_api_key',
      EMAIL_FROM: 'test@example.com',
    },
    setupFiles: ['./vitest.setup.ts'],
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
          include: ['src/features/**/*.test.ts'],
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
          include: ['src/app/**/*.component.test.tsx'],
          exclude: ['node_modules'],
        },
      },
    ],
  },
});

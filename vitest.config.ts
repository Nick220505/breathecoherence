import { defineConfig } from 'vitest/config';
import { playwright } from '@vitest/browser-playwright';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  test: {
    coverage: {
      provider: 'v8',
      include: ['src/features/**/*', 'src/app/api/**/*'],
      exclude: ['**/*.test.ts', '**/*.test.tsx', '**/types.ts', '**/schema.ts'],
    },
    projects: [
      {
        test: {
          name: 'unit',
          isolate: false,
          environment: 'node',
          include: ['src/features/**/*.test.ts', 'src/app/api/**/*.test.ts'],
          exclude: ['**/*.component.test.tsx', 'node_modules'],
        },
      },
      {
        test: {
          name: 'component',
          include: ['src/features/**/*.component.test.tsx'],
          exclude: ['node_modules'],
          browser: {
            enabled: true,
            provider: playwright(),
            instances: [{ browser: 'chromium' }],
          },
        },
      },
    ],
  },
});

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
          include: ['src/features/**/*.test.ts', 'src/lib/**/*.test.ts'],
          exclude: ['node_modules'],
        },
      },
      {
        test: {
          name: 'integration',
          environment: 'node',
          include: ['src/app/api/**/*.test.ts'],
          exclude: ['node_modules'],
        },
      },
      {
        test: {
          name: 'component',
          environment: 'jsdom',
          include: ['src/app/**/*.test.tsx', 'src/components/**/*.test.tsx'],
          exclude: ['node_modules'],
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
          exclude: ['node_modules'],
        },
      },
      {
        test: {
          name: 'sprint5-unit',
          environment: 'node',
          include: [
            'src/features/appointments/dates.test.ts',
            'src/features/appointments/service.test.ts',
            'src/features/chat/prompts.test.ts',
            'src/features/chat/service.test.ts',
            'src/features/chat/validators.test.ts',
            'src/features/categories/service.test.ts',
            'src/features/categories/validators.test.ts',
            'src/features/dashboard/service.test.ts',
            'src/features/orders/service.test.ts',
            'src/features/orders/validators.test.ts',
            'src/features/payments/service.test.ts',
            'src/features/products/service.test.ts',
            'src/features/products/validators.test.ts',
            'src/features/users/service.test.ts',
            'src/features/users/validators.test.ts',
          ],
          exclude: ['node_modules'],
        },
      },
      {
        test: {
          name: 'sprint5-integration',
          environment: 'node',
          include: [
            'src/app/api/chat/route.test.ts',
            'src/app/api/categories/**/route.test.ts',
            'src/app/api/orders/[[]id[]]/route.test.ts',
            'src/app/api/payments/[[]id[]]/route.test.ts',
            'src/app/api/products/**/route.test.ts',
            'src/app/api/stripe/webhooks/route.test.ts',
          ],
          exclude: ['node_modules'],
        },
      },
      {
        test: {
          name: 'sprint5-component',
          environment: 'jsdom',
          include: [
            'src/app/**/components/chat-bot/*.test.tsx',
            'src/app/**/dashboard/categories/components/*.test.tsx',
            'src/app/**/dashboard/components/appointments-card.test.tsx',
            'src/app/**/dashboard/components/categories-card.test.tsx',
            'src/app/**/dashboard/components/order-status-chart.test.tsx',
            'src/app/**/dashboard/components/order-status-pie-chart.test.tsx',
            'src/app/**/dashboard/components/orders-card.test.tsx',
            'src/app/**/dashboard/components/product-stock-bar-chart.test.tsx',
            'src/app/**/dashboard/components/product-stock-chart.test.tsx',
            'src/app/**/dashboard/components/products-card.test.tsx',
            'src/app/**/dashboard/components/recent-activity-chart.test.tsx',
            'src/app/**/dashboard/components/sales-overview-bar-chart.test.tsx',
            'src/app/**/dashboard/components/sales-overview-chart.test.tsx',
            'src/app/**/dashboard/components/users-card.test.tsx',
            'src/app/**/dashboard/orders/components/*.test.tsx',
            'src/app/**/dashboard/products/components/*.test.tsx',
            'src/app/**/dashboard/reports/components/*.test.tsx',
            'src/app/**/dashboard/users/components/*.test.tsx',
            'src/components/order-status-badge.test.tsx',
          ],
          exclude: ['node_modules'],
        },
      },
    ],
  },
});

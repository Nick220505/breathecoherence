import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      'no-duplicate-imports': ['error', { allowSeparateTypeImports: false }],
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'next/link',
              message:
                "Use `Link` from '@/i18n/routing' instead - this app uses localized pathnames.",
            },
            {
              name: 'next/navigation',
              importNames: ['redirect', 'useRouter'],
              message:
                "Use `redirect`/`useRouter` from '@/i18n/routing' instead - this app uses localized pathnames.",
            },
          ],
        },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    '.next/**',
    'out/**',
    'build/**',
    'next-env.d.ts',
    // Generated coverage output:
    'coverage/**',
  ]),
]);

export default eslintConfig;

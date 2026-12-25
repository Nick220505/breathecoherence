import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';
import importX from 'eslint-plugin-import-x';

import { noHardcodedColors } from './eslint-rules/no-hardcoded-colors';
import { translationNamespaceMatchesComponent } from './eslint-rules/translation-namespace-matches-component';

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    linterOptions: {
      noInlineConfig: true,
    },
    plugins: {
      local: {
        rules: {
          'no-hardcoded-colors': noHardcodedColors,
          'translation-namespace-matches-component':
            translationNamespaceMatchesComponent,
        },
      },
      'import-x': importX,
    },
    rules: {
      'no-duplicate-imports': ['error', { allowSeparateTypeImports: false }],
      'import-x/order': [
        'error',
        {
          groups: ['builtin', 'external', 'internal', ['parent', 'sibling']],
          pathGroups: [
            {
              pattern: '{react,react-dom,next}{,/**}',
              group: 'external',
              position: 'before',
            },
            {
              pattern: '@/**',
              group: 'internal',
            },
          ],
          pathGroupsExcludedImportTypes: [],
          'newlines-between': 'always',
          distinctGroup: false,
          alphabetize: { order: 'asc', caseInsensitive: true },
        },
      ],
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'motion/react',
              importNames: ['motion'],
              message:
                "Use `import * as m from 'motion/react-m'` instead - the animation code loads after the page (src/components/providers/motion-provider.tsx).",
            },
            {
              name: 'next/link',
              message:
                "Use `Link` from '@/i18n/navigation' instead - this app uses localized pathnames.",
            },
            {
              name: 'next/navigation',
              importNames: ['redirect', 'useRouter', 'usePathname'],
              message:
                "Use `redirect`/`useRouter`/`usePathname` from '@/i18n/navigation' instead - this app uses localized pathnames.",
            },
          ],
        },
      ],
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/repository', '**/repository.ts'],
              message:
                'Only services may import repositories. Add a service method and call that instead.',
            },
          ],
        },
      ],
      'no-restricted-syntax': [
        'error',
        {
          selector:
            'ExportDefaultDeclaration, ExportSpecifier[exported.name="default"]',
          message:
            'Use named exports. Default exports are only allowed where Next.js or a tool requires them.',
        },
      ],
      'no-restricted-properties': [
        'error',
        {
          property: 'toFixed',
          message:
            "Money is stored as integer cents. Use `toCents`, `fromCents`, `centsToDecimalString`, or `formatMoney` from '@/lib/money' instead.",
        },
      ],
      'func-style': [
        'error',
        'expression',
        { overrides: { namedExports: 'declaration' } },
      ],
      '@typescript-eslint/consistent-type-assertions': [
        'error',
        { assertionStyle: 'never' },
      ],
      '@typescript-eslint/ban-ts-comment': [
        'error',
        {
          'ts-expect-error': true,
          'ts-ignore': true,
          'ts-nocheck': true,
          'ts-check': false,
        },
      ],
      '@typescript-eslint/no-empty-object-type': [
        'error',
        { allowInterfaces: 'with-single-extends' },
      ],
      'local/translation-namespace-matches-component': 'error',
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      'local/no-hardcoded-colors': 'error',
    },
  },
  {
    files: ['src/components/email-templates/**/*.tsx'],
    rules: {
      'local/no-hardcoded-colors': ['error', { onlyBrand: true }],
    },
  },
  {
    files: [
      'src/features/*/service.ts',
      'src/features/*/service.test.ts',
      'src/features/*/repository.database.test.ts',
    ],
    rules: {
      '@typescript-eslint/no-restricted-imports': 'off',
    },
  },
  {
    files: ['src/features/*/repository.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector:
            'ExportDefaultDeclaration, ExportSpecifier[exported.name="default"]',
          message:
            'Use named exports. Default exports are only allowed where Next.js or a tool requires them.',
        },
        {
          selector: 'ThrowStatement > NewExpression',
          message:
            'Repositories must not throw errors they construct. Let driver errors propagate untouched and throw custom errors from the service layer instead.',
        },
      ],
    },
  },
  {
    files: ['src/app/api/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'motion/react',
              importNames: ['motion'],
              message:
                "Use `import * as m from 'motion/react-m'` instead - the animation code loads after the page (src/components/providers/motion-provider.tsx).",
            },
            {
              name: 'next/link',
              message:
                "Use `Link` from '@/i18n/navigation' instead - this app uses localized pathnames.",
            },
            {
              name: 'next/navigation',
              importNames: ['redirect', 'useRouter', 'usePathname'],
              message:
                "Use `redirect`/`useRouter`/`usePathname` from '@/i18n/navigation' instead - this app uses localized pathnames.",
            },
            {
              name: 'next-intl/server',
              importNames: ['getLocale', 'getTranslations'],
              message:
                "Middleware locale context is unavailable under `/api` (`proxy.ts` does not run there). Read the locale from the request with `getRequestLocale` from '@/lib/locale' instead, and pass it to the code that translates, such as an email template.",
            },
          ],
        },
      ],
    },
  },
  {
    files: [
      'src/app/**/{page,layout,template,default,loading,error,global-error,not-found,global-not-found}.tsx',
      'src/app/**/{sitemap,robots,manifest}.ts',
      'src/app/**/{opengraph-image,twitter-image,icon,apple-icon}.tsx',
      'src/proxy.ts',
      'src/i18n/request.ts',
      '*.config.{ts,mjs,js}',
      'e2e/coverage/report.ts',
    ],
    rules: {
      'no-restricted-syntax': 'off',
    },
  },
  {
    files: ['**/*.test.{ts,tsx}', 'src/components/ui/**'],
    rules: {
      '@typescript-eslint/consistent-type-assertions': 'off',
    },
  },
  {
    files: ['src/components/ui/**'],
    rules: {
      'import-x/order': 'off',
      'func-style': 'off',
    },
  },
  globalIgnores([
    '.next/**',
    'out/**',
    'build/**',
    'next-env.d.ts',
    'coverage/**',
    '.openapi-gen/**',
  ]),
]);

export default eslintConfig;

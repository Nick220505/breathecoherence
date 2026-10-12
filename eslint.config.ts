import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

import { translationNamespaceMatchesComponent } from './eslint-rules/translation-namespace-matches-component';

const localizedNavigationImports = [
  {
    name: 'next/link',
    message:
      "Use `Link` from '@/i18n/routing' instead - this app uses localized pathnames.",
  },
  {
    name: 'next/navigation',
    importNames: ['redirect', 'useRouter', 'usePathname'],
    message:
      "Use `redirect`/`useRouter`/`usePathname` from '@/i18n/routing' instead - this app uses localized pathnames.",
  },
];

const repositoryImports = {
  group: ['**/repository', '**/repository.ts'],
  message:
    'Only services may import repositories. Add a service method and call that instead.',
};

const defaultExportSelectors = [
  {
    selector: 'ExportDefaultDeclaration',
    message:
      'Use named exports. Default exports are only allowed where Next.js or a tool requires them.',
  },
  {
    selector: 'ExportSpecifier[exported.name="default"]',
    message:
      'Use named exports. Default exports are only allowed where Next.js or a tool requires them.',
  },
];

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    linterOptions: {
      noInlineConfig: true,
      reportUnusedInlineConfigs: 'error',
    },
    plugins: {
      local: {
        rules: {
          'translation-namespace-matches-component':
            translationNamespaceMatchesComponent,
        },
      },
    },
    rules: {
      'no-duplicate-imports': ['error', { allowSeparateTypeImports: false }],
      'no-restricted-imports': [
        'error',
        { paths: localizedNavigationImports, patterns: [repositoryImports] },
      ],
      'no-restricted-syntax': ['error', ...defaultExportSelectors],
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
      'local/translation-namespace-matches-component': 'error',
    },
  },
  {
    files: ['src/features/*/service.ts', 'src/features/*/service.test.ts'],
    rules: {
      'no-restricted-imports': ['error', { paths: localizedNavigationImports }],
    },
  },
  {
    files: [
      'src/app/**/{page,layout,template,default,loading,error,global-error,not-found}.tsx',
      'src/app/**/{sitemap,robots,manifest}.ts',
      'src/app/**/{opengraph-image,twitter-image,icon,apple-icon}.tsx',
      'src/proxy.ts',
      'src/i18n/request.ts',
      '*.config.{ts,mjs,js}',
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

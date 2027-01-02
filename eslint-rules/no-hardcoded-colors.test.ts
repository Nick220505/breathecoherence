import { RuleTester } from 'eslint';
import { describe, it } from 'vitest';

import { noHardcodedColors } from './no-hardcoded-colors';

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 'latest',
    sourceType: 'module',
    parserOptions: { ecmaFeatures: { jsx: true } },
  },
});

ruleTester.run('no-hardcoded-colors', noHardcodedColors, {
  valid: [
    {
      name: 'brand colors',
      code: `<p className="text-brand-600 dark:text-brand-accent-400" />`,
    },
    {
      name: 'theme colors',
      code: `<p className="text-destructive bg-success hover:bg-warning/70" />`,
    },
    {
      name: 'decorative colors that the theme does not have',
      code: `<p className="text-pink-500 border-sky-500/10" />`,
    },
    {
      name: 'colors of an email, which cannot read the theme',
      code: `<p className="text-red-600 bg-gray-100" />`,
      options: [{ onlyBrand: true }],
    },
    {
      name: 'text that only names a color',
      code: `<p title="Blue 100 ml bottle, purple-ish">{'blue-green'}</p>`,
    },
  ],
  invalid: [
    {
      name: 'colors that the theme already has',
      code: `<p className="text-red-600 dark:bg-gray-950/50" />`,
      errors: [
        {
          messageId: 'hardcodedThemeColor',
          data: { color: 'red-600', replacement: 'destructive' },
        },
        {
          messageId: 'hardcodedThemeColor',
          data: {
            color: 'gray-950',
            replacement: 'muted, foreground or border',
          },
        },
      ],
    },
    {
      name: 'brand colors of an email',
      code: `<p className="text-purple-600 text-red-600" />`,
      options: [{ onlyBrand: true }],
      errors: [
        {
          messageId: 'hardcodedBrandColor',
          data: { color: 'purple-600', replacement: 'brand-600' },
        },
      ],
    },
    {
      name: 'a class with a variant and an opacity',
      code: `<p className="p-4 dark:hover:border-purple-500/20" />`,
      errors: [
        {
          messageId: 'hardcodedBrandColor',
          data: { color: 'purple-500', replacement: 'brand-500' },
        },
      ],
    },
    {
      name: 'every color of a gradient',
      code: `const classes = 'from-purple-600 to-blue-600';`,
      errors: [
        {
          messageId: 'hardcodedBrandColor',
          data: { color: 'purple-600', replacement: 'brand-600' },
        },
        {
          messageId: 'hardcodedBrandColor',
          data: { color: 'blue-600', replacement: 'brand-accent-600' },
        },
      ],
    },
    {
      name: 'a class inside a template literal',
      code: 'const classes = `text-blue-500 ${size}`;',
      errors: [
        {
          messageId: 'hardcodedBrandColor',
          data: { color: 'blue-500', replacement: 'brand-accent-500' },
        },
      ],
    },
  ],
});

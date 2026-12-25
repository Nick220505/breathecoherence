import { RuleTester } from 'eslint';
import { describe, it } from 'vitest';

import { noHardcodedBrandColors } from './no-hardcoded-brand-colors';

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

ruleTester.run('no-hardcoded-brand-colors', noHardcodedBrandColors, {
  valid: [
    {
      name: 'brand colors',
      code: `<p className="text-brand-600 dark:text-brand-accent-400" />`,
    },
    {
      name: 'colors that are not part of the brand',
      code: `<p className="text-red-600 bg-gray-100 border-sky-500/10" />`,
    },
    {
      name: 'text that only names a color',
      code: `<p title="Blue 100 ml bottle, purple-ish">{'blue-green'}</p>`,
    },
  ],
  invalid: [
    {
      name: 'a class with a variant and an opacity',
      code: `<p className="p-4 dark:hover:border-purple-500/20" />`,
      errors: [
        {
          messageId: 'hardcodedColor',
          data: { color: 'purple-500', replacement: 'brand-500' },
        },
      ],
    },
    {
      name: 'every color of a gradient',
      code: `const classes = 'from-purple-600 to-blue-600';`,
      errors: [
        {
          messageId: 'hardcodedColor',
          data: { color: 'purple-600', replacement: 'brand-600' },
        },
        {
          messageId: 'hardcodedColor',
          data: { color: 'blue-600', replacement: 'brand-accent-600' },
        },
      ],
    },
    {
      name: 'a class inside a template literal',
      code: 'const classes = `text-blue-500 ${size}`;',
      errors: [
        {
          messageId: 'hardcodedColor',
          data: { color: 'blue-500', replacement: 'brand-accent-500' },
        },
      ],
    },
  ],
});

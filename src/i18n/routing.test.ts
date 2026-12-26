import { existsSync, globSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, test } from 'vitest';

import { routing } from './routing';

const pagesFolder = path.resolve(import.meta.dirname, '../app/[locale]');
const pages = Object.entries(routing.pathnames);
const localizedPages = pages.map(([page, address]) =>
  typeof address === 'string'
    ? { page, en: address, es: address }
    : { page, ...address },
);

const getParameters = (address: string) => address.match(/\[\w+\]/g) ?? [];

/** The address of a page does not show its folders in parentheses. */
const existingPages = globSync('**/page.tsx', { cwd: pagesFolder }).map(
  (file) =>
    `/${path
      .dirname(file)
      .split(path.sep)
      .filter((folder) => folder !== '.' && !folder.startsWith('('))
      .join('/')}`,
);

describe('routing', () => {
  test('uses English when the visitor has no known language', () => {
    expect(routing.locales).toEqual(['en', 'es']);
    expect(routing.defaultLocale).toBe('en');
  });

  test('knows every page of the app, and no page that does not exist', () => {
    expect(existsSync(pagesFolder)).toBe(true);
    expect(pages.map(([page]) => page).sort()).toEqual(
      existingPages.filter((page) => !page.includes('[...')).sort(),
    );
  });

  test.each(localizedPages)(
    'keeps the parameters of $page in both languages',
    ({ page, en, es }) => {
      expect(getParameters(en)).toEqual(getParameters(page));
      expect(getParameters(es)).toEqual(getParameters(page));
    },
  );

  test.each(['en', 'es'] as const)(
    'no two pages share an address in %s',
    (locale) => {
      const addresses = localizedPages.map((page) => page[locale]);

      expect(new Set(addresses).size).toBe(addresses.length);
    },
  );
});

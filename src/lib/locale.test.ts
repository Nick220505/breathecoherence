import { NextRequest } from 'next/server';
import { describe, expect, test, vi } from 'vitest';

import { getRequestLocale, resolveLocale } from './locale';

vi.mock('@/i18n/routing', () => ({
  routing: {
    defaultLocale: 'en',
    locales: ['en', 'es'],
  },
}));

describe('resolveLocale', () => {
  test.each([
    ['es', 'es'],
    ['en', 'en'],
    ['fr', 'en'],
    ['', 'en'],
    [null, 'en'],
    [undefined, 'en'],
  ])('resolves %s to %s', (requested, expected) => {
    expect(resolveLocale(requested)).toBe(expected);
  });
});

describe('getRequestLocale', () => {
  test('reads the locale from the query parameter', () => {
    const request = new NextRequest('http://localhost/api/products?locale=es');

    expect(getRequestLocale(request)).toBe('es');
  });

  test('falls back to the default locale when the parameter is missing', () => {
    const request = new NextRequest('http://localhost/api/products');

    expect(getRequestLocale(request)).toBe('en');
  });

  test('falls back to the default locale when the parameter is invalid', () => {
    const request = new NextRequest('http://localhost/api/products?locale=fr');

    expect(getRequestLocale(request)).toBe('en');
  });
});

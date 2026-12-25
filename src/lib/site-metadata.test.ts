import { describe, expect, test } from 'vitest';

import {
  getPageAlternates,
  getPageLanguages,
  getPageUrl,
} from './site-metadata';

describe('site metadata', () => {
  test('uses the translated address of each language', () => {
    expect(getPageUrl('en', () => '/store')).toBe(
      'https://www.breathecoherence.com/en/store',
    );
    expect(getPageUrl('es', () => '/store')).toBe(
      'https://www.breathecoherence.com/es/tienda',
    );
  });

  test('fills in the product id', () => {
    const languages = getPageLanguages(() => ({
      pathname: '/store/product/[id]',
      params: { id: 'p1' },
    }));

    expect(languages).toEqual({
      en: 'https://www.breathecoherence.com/en/store/product/p1',
      es: 'https://www.breathecoherence.com/es/tienda/producto/p1',
      'x-default': 'https://www.breathecoherence.com/en/store/product/p1',
    });
  });

  test('points each page to itself and to its translations', () => {
    expect(getPageAlternates('es', () => '/')).toEqual({
      canonical: 'https://www.breathecoherence.com/es',
      languages: {
        en: 'https://www.breathecoherence.com/en',
        es: 'https://www.breathecoherence.com/es',
        'x-default': 'https://www.breathecoherence.com/en',
      },
    });
  });
});

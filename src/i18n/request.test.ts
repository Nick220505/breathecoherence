import * as rootParams from 'next/root-params';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import en from '@/messages/en.json';
import es from '@/messages/es.json';

import getRequestConfig from './request';

vi.mock('next/root-params', () => ({ locale: vi.fn() }));
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NOT_FOUND');
  },
}));
vi.mock('next-intl/server', () => ({
  getRequestConfig: (createConfig: unknown) => createConfig,
}));

const getConfig = (locale?: 'en' | 'es') =>
  getRequestConfig({ locale, requestLocale: Promise.resolve(undefined) });

beforeEach(() => {
  vi.resetAllMocks();
});

describe('the language of a request', () => {
  test.each([
    { locale: 'en', messages: en },
    { locale: 'es', messages: es },
  ])('comes from the address: $locale', async ({ locale, messages }) => {
    vi.mocked(rootParams.locale).mockResolvedValue(locale);

    expect(await getConfig()).toEqual({ locale, messages });
  });

  test('is the one that the code asks for, whatever the address says', async () => {
    vi.mocked(rootParams.locale).mockResolvedValue('en');

    expect(await getConfig('es')).toEqual({ locale: 'es', messages: es });
  });

  test.each(['fr', 'EN', ''])(
    'shows the 404 page for the language "%s"',
    async (locale) => {
      vi.mocked(rootParams.locale).mockResolvedValue(locale);

      await expect(getConfig()).rejects.toThrow('NOT_FOUND');
    },
  );
});

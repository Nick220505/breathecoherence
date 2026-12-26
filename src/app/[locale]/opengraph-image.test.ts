import { createTranslator, type Locale } from 'next-intl';
import { describe, expect, test, vi } from 'vitest';

import en from '@/messages/en.json';
import es from '@/messages/es.json';

import OpenGraphImage, {
  contentType,
  generateStaticParams,
  size,
} from './opengraph-image';

const { mockGetTranslations } = vi.hoisted(() => ({
  mockGetTranslations: vi.fn(),
}));

vi.mock('next/cache', () => ({ cacheLife: vi.fn() }));
vi.mock('next-intl/server', () => ({ getTranslations: mockGetTranslations }));

interface TranslatorOptions {
  locale: Locale;
  namespace: 'OpenGraphImage';
}

const drawFor = async (locale: string) => {
  mockGetTranslations.mockImplementation(
    ({ locale: textLocale, namespace }: TranslatorOptions) =>
      Promise.resolve(
        createTranslator({
          locale: textLocale,
          messages: textLocale === 'es' ? es : en,
          namespace,
        }),
      ),
  );
  const response = await OpenGraphImage({
    params: Promise.resolve({ locale }),
  });
  return { response, image: Buffer.from(await response.arrayBuffer()) };
};

describe('OpenGraphImage', () => {
  test.each(['en', 'es'])('draws a large image in %s', async (locale) => {
    const { response, image } = await drawFor(locale);

    expect(mockGetTranslations).toHaveBeenLastCalledWith({
      locale,
      namespace: 'OpenGraphImage',
    });
    expect(response.headers.get('Content-Type')).toBe(contentType);
    expect(image.toString('latin1', 1, 4)).toBe('PNG');
    expect({
      width: image.readUInt32BE(16),
      height: image.readUInt32BE(20),
    }).toEqual(size);
  });

  test('uses English for a language that the store does not have', async () => {
    await drawFor('fr');

    expect(mockGetTranslations).toHaveBeenLastCalledWith({
      locale: 'en',
      namespace: 'OpenGraphImage',
    });
  });

  test('is drawn ahead of time in every language', () => {
    expect(generateStaticParams()).toEqual([
      { locale: 'en' },
      { locale: 'es' },
    ]);
  });
});

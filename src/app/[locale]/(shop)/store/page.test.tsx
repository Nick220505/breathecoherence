import { beforeEach, describe, expect, test, vi } from 'vitest';

import { categoryService } from '@/features/categories/service';

import { generateMetadata } from './page';

vi.mock('next-intl/server', () => ({
  getLocale: async () => 'es',
  getTranslations: async () => (key: string) => key,
}));
vi.mock('@/i18n/navigation', () => ({
  getPathname: ({ href, locale }: { href: unknown; locale: string }) =>
    `/${locale}${JSON.stringify(href)}`,
}));
vi.mock('@/features/categories/service', () => ({
  categoryService: { getAllCached: vi.fn() },
}));
vi.mock('./components/store-catalog', () => ({ StoreCatalog: () => null }));

describe('store page metadata', () => {
  beforeEach(() => {
    vi.mocked(categoryService.getAllCached).mockResolvedValue([
      {
        id: 'category-1',
        name: 'Geometría Sagrada',
        defaultName: 'Sacred Geometry',
        description: 'Figuras de resina.',
        slug: 'sacred-geometry',
        createdAt: new Date('2026-01-01'),
        updatedAt: new Date('2026-01-01'),
      },
    ]);
  });

  test('describes the whole store', async () => {
    const metadata = await generateMetadata({
      params: Promise.resolve({ locale: 'en' }),
      searchParams: Promise.resolve({}),
    });

    expect(metadata).toMatchObject({
      title: 'title',
      alternates: {
        canonical: 'https://www.breathecoherence.com/es"/store"',
      },
    });
  });

  test('describes the chosen category and points to one address for it', async () => {
    const metadata = await generateMetadata({
      params: Promise.resolve({ locale: 'en' }),
      searchParams: Promise.resolve({ category: 'Sacred Geometry' }),
    });

    expect(metadata).toMatchObject({
      title: 'Geometría Sagrada',
      description: 'Figuras de resina.',
      alternates: {
        canonical: expect.stringContaining('{"categoria":"sacred-geometry"}'),
        languages: {
          en: expect.stringContaining('{"category":"sacred-geometry"}'),
        },
      },
    });
  });
});

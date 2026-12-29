import { beforeEach, describe, expect, test, vi } from 'vitest';

import { categoryService } from '@/features/categories/service';
import { productService } from '@/features/products/service';

import sitemap from './sitemap';

vi.mock('@/features/categories/service', () => ({
  categoryService: { getAllCached: vi.fn() },
}));
vi.mock('@/features/products/service', () => ({
  productService: { getActiveCached: vi.fn() },
}));

const site = 'https://www.breathecoherence.com';

describe('sitemap.xml', () => {
  beforeEach(() => {
    vi.mocked(categoryService.getAllCached).mockResolvedValue([]);
    vi.mocked(productService.getActiveCached).mockResolvedValue([]);
  });

  test('lists the public pages in both languages when the store is empty', async () => {
    const entries = await sitemap();

    expect(entries.map(({ url }) => url)).toEqual([
      `${site}/en`,
      `${site}/es`,
      `${site}/en/store`,
      `${site}/es/tienda`,
      `${site}/en/store/custom-blend`,
      `${site}/es/tienda/mezcla-personalizada`,
      `${site}/en/store/flower-essences`,
      `${site}/es/tienda/esencias-florales`,
      `${site}/en/therapeutic-appointments`,
      `${site}/es/citas-terapeuticas`,
      `${site}/en/privacy`,
      `${site}/es/privacidad`,
    ]);
  });

  test('adds every category and product with its translation', async () => {
    vi.mocked(categoryService.getAllCached).mockResolvedValue([
      {
        id: 'category-1',
        name: 'Sacred Geometry',
        defaultName: 'Sacred Geometry',
        description: 'Resin figures.',
        slug: 'sacred-geometry',
        createdAt: new Date('2026-01-01'),
        updatedAt: new Date('2026-01-01'),
      },
    ]);
    vi.mocked(productService.getActiveCached).mockResolvedValue([
      {
        id: 'p1',
        name: 'Seed of Life',
        description: 'A resin figure.',
        priceCents: 2200,
        stock: 12,
        minStock: 5,
        isActive: true,
        imageUrl: null,
        categoryId: 'category-1',
        createdAt: new Date('2026-01-01'),
        updatedAt: new Date('2026-01-01'),
        category: null,
      },
    ]);

    const entries = await sitemap();

    expect(entries.slice(-4)).toEqual([
      expect.objectContaining({
        url: `${site}/en/store?category=sacred-geometry`,
      }),
      expect.objectContaining({
        url: `${site}/es/tienda?categoria=sacred-geometry`,
      }),
      expect.objectContaining({ url: `${site}/en/store/product/p1` }),
      {
        url: `${site}/es/tienda/producto/p1`,
        alternates: {
          languages: {
            en: `${site}/en/store/product/p1`,
            es: `${site}/es/tienda/producto/p1`,
            'x-default': `${site}/en/store/product/p1`,
          },
        },
      },
    ]);
  });
});

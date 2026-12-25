import { describe, expect, test, vi } from 'vitest';

import { productService } from '@/features/products/service';

import CustomBlendPage from './page';

vi.mock('next-intl/server', () => ({ getLocale: async () => 'es' }));
vi.mock('@/i18n/navigation', () => ({ getPathname: vi.fn() }));
vi.mock('@/features/products/service', () => ({
  productService: { getByCategory: vi.fn().mockResolvedValue([]) },
}));
vi.mock('./components/custom-blend-form', () => ({
  CustomBlendForm: () => null,
}));

describe('CustomBlendPage', () => {
  test('offers the flower essences in the language of the page', async () => {
    await CustomBlendPage();

    expect(productService.getByCategory).toHaveBeenCalledWith(
      'flower-essence',
      'es',
    );
  });
});

import { describe, expect, test, vi } from 'vitest';

import { productService } from '@/features/products/service';

import CustomBlendPage, { dynamic } from './page';

vi.mock('next-intl/server', () => ({ getLocale: async () => 'es' }));
vi.mock('@/features/products/service', () => ({
  productService: { getByCategory: vi.fn().mockResolvedValue([]) },
}));
vi.mock('./components/custom-blend-form', () => ({
  CustomBlendForm: () => null,
}));

describe('CustomBlendPage', () => {
  test('reads the current essences on every visit', async () => {
    await CustomBlendPage();

    expect(dynamic).toBe('force-dynamic');
    expect(productService.getByCategory).toHaveBeenCalledWith(
      'flower-essence',
      'es',
    );
  });
});

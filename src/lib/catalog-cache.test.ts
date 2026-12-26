import { revalidateTag } from 'next/cache';
import { expect, test, vi } from 'vitest';

import { CATALOG_CACHE_TAG, expireCatalogCache } from './catalog-cache';

vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({ revalidateTag: vi.fn() }));

test('nobody gets the old catalog after it expires', () => {
  expireCatalogCache();

  expect(revalidateTag).toHaveBeenCalledExactlyOnceWith(CATALOG_CACHE_TAG, {
    expire: 0,
  });
});

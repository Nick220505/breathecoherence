import 'server-only';

import { revalidateTag } from 'next/cache';

export const CATALOG_CACHE_TAG = 'catalog';

export function expireCatalogCache(): void {
  revalidateTag(CATALOG_CACHE_TAG, { expire: 0 });
}

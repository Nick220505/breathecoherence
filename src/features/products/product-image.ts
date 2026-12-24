import {
  FLOWER_ESSENCE_SLUG,
  SACRED_GEOMETRY_SLUG,
} from '@/features/categories/constants';

import type { ProductImageSource } from './types';

export function getProductImage({
  id,
  imageUrl,
  category,
}: ProductImageSource): string {
  if (imageUrl) return imageUrl;

  switch (category?.slug) {
    case SACRED_GEOMETRY_SLUG:
      return `/products/sacred-geometry.svg#${id}`;
    case FLOWER_ESSENCE_SLUG:
      return '/products/flower-essence.svg';
    default:
      return '/products/default.svg';
  }
}

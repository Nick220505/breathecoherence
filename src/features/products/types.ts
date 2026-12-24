import type { Category } from '@/features/categories/schema';
import type { LocalizedCategory } from '@/features/categories/types';

import type { Product } from './schema';
import type { CustomBlendBase } from './validators';

export type ProductWithCategory = Product & { category: Category | null };

export type LocalizedProduct = Product & {
  category: LocalizedCategory | null;
};

export type CatalogProductWithCategory = Pick<
  ProductWithCategory,
  'id' | 'name' | 'description' | 'priceCents' | 'stock' | 'category'
>;

export type CatalogProduct = Pick<
  LocalizedProduct,
  'id' | 'name' | 'description' | 'priceCents' | 'stock' | 'category'
>;

export interface ProductImageSource {
  id: string;
  imageBase64?: string | null;
  category: Pick<Category, 'slug'> | null;
}

export interface CustomBlendSelection {
  base: CustomBlendBase;
  essenceIds: string[];
}

export type StockStatus = 'OUT_OF_STOCK' | 'LOW_STOCK' | 'IN_STOCK';

export interface ProductFilters {
  categorySlug?: string;
  isActive?: boolean;
}

export type CartProduct = Omit<Product, 'minStock' | 'isActive'> & {
  customBlend?: CustomBlendSelection;
};

export type CartItem = CartProduct & { quantity: number };

export interface CartItemInput {
  id: string;
  quantity: number;
  customBlend?: CustomBlendSelection;
}

export interface ValidatedCartItem {
  id: string;
  productId: string | null;
  quantity: number;
  name: string;
  description: string;
  imageBase64: string | null;
  priceCents: number;
  customBlendEssenceIds: string[] | null;
}

export type ProductStockInfo = Pick<
  Product,
  'stock' | 'name' | 'description' | 'priceCents'
>;

export type ProductStockLevel = Pick<
  Product,
  'id' | 'name' | 'stock' | 'minStock' | 'updatedAt'
>;

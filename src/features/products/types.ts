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
  imageUrl?: string | null;
  category: Pick<Category, 'slug'> | null;
}

export interface CustomBlendSelection {
  base: CustomBlendBase;
  essenceIds: string[];
}

export type StockStatus = 'OUT_OF_STOCK' | 'LOW_STOCK' | 'IN_STOCK';

export interface ProductFilters {
  isActive?: boolean;
}

export type CartEssence = Pick<Product, 'id' | 'name' | 'stock'>;

export type CartProduct = Omit<Product, 'minStock' | 'isActive'> & {
  base?: CustomBlendBase;
  customBlend?: CustomBlendSelection & { essences: CartEssence[] };
};

export type CartItem = CartProduct & { quantity: number };

export interface CartItemInput {
  id: string;
  quantity: number;
  base?: CustomBlendBase;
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
  base: CustomBlendBase | null;
}

export type ProductStockInfo = Pick<
  Product,
  'stock' | 'name' | 'description' | 'priceCents'
> & {
  categorySlug: string | null;
};

export type LiveProduct = Pick<Product, 'id' | 'stock' | 'priceCents'>;

export type ProductName = Pick<Product, 'id' | 'name'>;

export type LocalizedProductName = ProductName & { defaultName: string };

export type ProductStockLevel = Pick<
  Product,
  'id' | 'name' | 'stock' | 'minStock' | 'updatedAt'
>;

import type { Product } from './schema';
import type { CustomBlendBase } from './validators';
import type { Category } from '@/features/categories/schema';

export type ProductWithCategory = Product & { category: Category | null };

export type ProductWithoutImage = Omit<ProductWithCategory, 'imageBase64'>;

export interface CustomBlendSelection {
  base: CustomBlendBase;
  essenceIds: string[];
}

export type CartProduct = Product & {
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
  price: number;
  customBlendEssenceIds: string[] | null;
}

export type ProductStockInfo = Pick<
  Product,
  'stock' | 'name' | 'description' | 'price'
>;

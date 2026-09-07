import type { Product } from './schema';
import type { Category } from '@/features/categories/schema';

export type ProductWithCategory = Product & { category: Category | null };

export type CartItem = Product & { quantity: number };

export type ProductStockInfo = { stock: number; name: string };

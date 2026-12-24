import type { Product } from './schema';
import type { StockStatus } from './types';

export function getStockStatus({
  stock,
  minStock,
}: Pick<Product, 'stock' | 'minStock'>): StockStatus {
  if (stock === 0) return 'OUT_OF_STOCK';
  return stock <= minStock ? 'LOW_STOCK' : 'IN_STOCK';
}

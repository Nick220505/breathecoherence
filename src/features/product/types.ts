import type { Product } from './schema';

export type ProductWithCategory = Product & {
  category: {
    id: string;
    name: string;
    description: string;
    createdAt: Date;
    updatedAt: Date;
  } | null;
};

export type ProductStockInfo = {
  stock: number;
  name: string;
};

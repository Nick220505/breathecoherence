import 'server-only';

import { and, eq, gte, sql } from 'drizzle-orm';

import type { Transaction } from '@/lib/drizzle';

import { products } from './schema';

interface StockItem {
  productId: string | null;
  customBlendEssenceIds: string[] | null;
  quantity: number;
}

const getProductQuantities = (items: StockItem[]): [string, number][] => {
  const quantities = new Map<string, number>();

  for (const { productId, customBlendEssenceIds, quantity } of items) {
    const productIds = productId ? [productId] : (customBlendEssenceIds ?? []);
    for (const id of productIds) {
      quantities.set(id, (quantities.get(id) ?? 0) + quantity);
    }
  }

  return [...quantities].toSorted(([firstId], [secondId]) =>
    firstId.localeCompare(secondId),
  );
};

export async function takeFromStock(
  tx: Transaction,
  items: StockItem[],
): Promise<void> {
  for (const [productId, quantity] of getProductQuantities(items)) {
    const [updatedProduct] = await tx
      .update(products)
      .set({ stock: sql`${products.stock} - ${quantity}` })
      .where(and(eq(products.id, productId), gte(products.stock, quantity)))
      .returning({ id: products.id });

    if (!updatedProduct) tx.rollback();
  }
}

export async function returnToStock(
  tx: Transaction,
  items: StockItem[],
): Promise<void> {
  for (const [productId, quantity] of getProductQuantities(items)) {
    await tx
      .update(products)
      .set({ stock: sql`${products.stock} + ${quantity}` })
      .where(eq(products.id, productId));
  }
}

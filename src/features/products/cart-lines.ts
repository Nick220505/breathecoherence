import { FLOWER_ESSENCE_SLUG } from '@/features/categories/constants';

import type {
  CartEssence,
  CartItem,
  CartItemInput,
  CartProduct,
  LocalizedProduct,
} from './types';
import type { CartChange, CustomBlendBase } from './validators';

type RefreshedProducts = Map<string, LocalizedProduct | null>;

const getLineProducts = (
  product: CartProduct,
): Pick<CartEssence, 'id' | 'stock'>[] =>
  product.customBlend ? product.customBlend.essences : [product];

const refreshBlend = (
  item: CartItem,
  customBlend: NonNullable<CartItem['customBlend']>,
  products: RefreshedProducts,
): CartItem | null => {
  const essences: CartEssence[] = [];

  for (const essenceId of customBlend.essenceIds) {
    const product = products.get(essenceId);
    if (product === undefined) {
      const knownEssence = customBlend.essences.find(
        (essence) => essence.id === essenceId,
      );
      if (!knownEssence) return item;
      essences.push(knownEssence);
      continue;
    }
    if (product?.category?.slug !== FLOWER_ESSENCE_SLUG) return null;
    essences.push({
      id: product.id,
      name: product.name,
      stock: product.stock,
    });
  }

  return { ...item, customBlend: { ...customBlend, essences } };
};

const refreshLine = (
  item: CartItem,
  products: RefreshedProducts,
): CartItem | null => {
  if (item.customBlend) return refreshBlend(item, item.customBlend, products);

  const product = products.get(item.id);
  if (product === undefined) return item;
  if (product === null) return null;

  return {
    ...item,
    name: product.name,
    description: product.description,
    priceCents: product.priceCents,
    stock: product.stock,
    imageBase64: product.imageBase64,
  };
};

export function getCartLineId({
  id,
  base,
}: Pick<CartProduct, 'id' | 'base'>): string {
  return base ? `${id}:${base}` : id;
}

export function getLineBase({
  base,
  customBlend,
}: Pick<CartProduct, 'base' | 'customBlend'>): CustomBlendBase | null {
  return customBlend?.base ?? base ?? null;
}

export function getEssenceNames({
  customBlend,
}: Pick<CartProduct, 'customBlend'>): string[] | null {
  if (!customBlend || customBlend.essences.length === 0) return null;
  return customBlend.essences.map((essence) => essence.name);
}

export function getProductUnits(items: CartItemInput[]): Map<string, number> {
  const units = new Map<string, number>();

  for (const { id, quantity, customBlend } of items) {
    for (const productId of customBlend?.essenceIds ?? [id]) {
      units.set(productId, (units.get(productId) ?? 0) + quantity);
    }
  }

  return units;
}

export function getRemainingUnits(
  product: CartProduct,
  items: CartItem[],
): number {
  const units = getProductUnits(items);
  return Math.min(
    ...getLineProducts(product).map(
      ({ id, stock }) => stock - (units.get(id) ?? 0),
    ),
  );
}

export function reconcileCart(
  items: CartItem[],
  products: RefreshedProducts,
): { items: CartItem[]; changes: CartChange[] } {
  const remainingStock = new Map<string, number>();
  const reconciledItems: CartItem[] = [];
  const changes: CartChange[] = [];

  for (const item of items) {
    const refreshedItem = refreshLine(item, products);
    const addChange = (kind: CartChange['kind'], quantity: number) =>
      changes.push({
        lineId: getCartLineId(item),
        kind,
        name: refreshedItem?.name ?? item.name,
        essenceNames: getEssenceNames(refreshedItem ?? item),
        base: getLineBase(item),
        quantity,
        priceCents: refreshedItem?.priceCents ?? item.priceCents,
      });

    if (!refreshedItem) {
      addChange('REMOVED', 0);
      continue;
    }

    const isEssence =
      products.get(item.id)?.category?.slug === FLOWER_ESSENCE_SLUG;
    if (isEssence && !item.base) {
      addChange('BASE_REQUIRED', 0);
      continue;
    }

    const lineProducts = getLineProducts(refreshedItem);
    const availableUnits = Math.min(
      ...lineProducts.map(({ id, stock }) => remainingStock.get(id) ?? stock),
    );
    const quantity = Math.min(item.quantity, availableUnits);
    if (quantity <= 0) {
      addChange('REMOVED', 0);
      continue;
    }

    for (const { id, stock } of lineProducts) {
      remainingStock.set(id, (remainingStock.get(id) ?? stock) - quantity);
    }
    if (quantity < item.quantity) addChange('REDUCED', quantity);
    if (refreshedItem.priceCents !== item.priceCents)
      addChange('PRICE_CHANGED', quantity);

    reconciledItems.push({ ...refreshedItem, quantity });
  }

  return { items: reconciledItems, changes };
}

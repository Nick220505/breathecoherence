'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { BaseChoice } from '@/components/base-choice';
import { FormError } from '@/components/form-error';
import { FLOWER_ESSENCE_SLUG } from '@/features/categories/constants';
import { showCartToast } from '@/features/products/cart-toast';
import type { LocalizedProduct } from '@/features/products/types';
import { useCart } from '@/features/products/use-cart';
import type { CustomBlendBase } from '@/features/products/validators';

import { AddToCartButton } from './add-to-cart-button';

interface ProductPurchaseProps {
  product: LocalizedProduct;
}

export function ProductPurchase({ product }: Readonly<ProductPurchaseProps>) {
  const t = useTranslations('ProductPurchase');
  const { addToCart, canAddToCart } = useCart();
  const [selectedBase, setSelectedBase] = useState<CustomBlendBase | null>(
    null,
  );
  const [addToCartError, setAddToCartError] = useState('');

  const isFlowerEssence = product.category?.slug === FLOWER_ESSENCE_SLUG;
  const isOutOfStock = product.stock === 0;

  const handleAddToCart = () => {
    if (isFlowerEssence && !selectedBase) {
      setAddToCartError(t('baseRequired'));
      return;
    }

    const isAdded = addToCart({ ...product, base: selectedBase ?? undefined });
    setAddToCartError(isAdded ? '' : t('outOfStock'));
    if (isAdded)
      showCartToast({
        message: t('added', { name: product.name }),
        viewCartLabel: t('viewCart'),
      });
  };

  return (
    <div className="space-y-7">
      {isFlowerEssence && !isOutOfStock && (
        <BaseChoice
          value={selectedBase}
          onChange={(base) => {
            setSelectedBase(base);
            setAddToCartError('');
          }}
        />
      )}

      <div className="space-y-3">
        <FormError message={addToCartError} />
        <AddToCartButton
          onClick={handleAddToCart}
          isOutOfStock={isOutOfStock}
          canAddMore={canAddToCart(product)}
          className="w-full"
        />
        <p className="text-muted-foreground text-center text-sm">
          {t('taxAtCheckout')}
        </p>
      </div>
    </div>
  );
}

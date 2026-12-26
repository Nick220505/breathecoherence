'use client';

import { useId, useState } from 'react';
import { useTranslations } from 'next-intl';

import { FormError } from '@/components/form-error';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { FLOWER_ESSENCE_SLUG } from '@/features/categories/constants';
import type { LocalizedProduct } from '@/features/products/types';
import { useCart } from '@/features/products/use-cart';
import {
  type CustomBlendBase,
  customBlendBaseEnum,
} from '@/features/products/validators';

import { AddToCartButton } from './add-to-cart-button';

interface ProductPurchaseProps {
  product: LocalizedProduct;
}

export function ProductPurchase({ product }: Readonly<ProductPurchaseProps>) {
  const t = useTranslations('ProductPurchase');
  const { addToCart, canAddToCart } = useCart();
  const [selectedBase, setSelectedBase] = useState<CustomBlendBase>();
  const baseId = useId();
  const [addToCartError, setAddToCartError] = useState<string>('');

  const isFlowerEssence = product.category?.slug === FLOWER_ESSENCE_SLUG;
  const baseOptions = [
    { value: 'brandy', label: t('base.brandy') },
    { value: 'water', label: t('base.water') },
  ];

  const handleAddToCart = () => {
    const isAdded = addToCart({ ...product, base: selectedBase });
    setAddToCartError(isAdded ? '' : t('outOfStock'));
  };

  return (
    <>
      {isFlowerEssence && (
        <div className="border-brand-500/10 rounded-xl border bg-white/5 p-6 backdrop-blur-xs dark:bg-white/5">
          <label
            htmlFor={baseId}
            className="text-foreground text-sm font-medium"
          >
            {t('base.label')}
            <span className="text-destructive ml-1">*</span>
          </label>
          <Select
            items={baseOptions}
            onValueChange={(value) => {
              const { data } = customBlendBaseEnum.safeParse(value);
              if (data) setSelectedBase(data);
            }}
            value={selectedBase ?? null}
          >
            <SelectTrigger id={baseId} className="w-full">
              <SelectValue placeholder={t('selectOption')} />
            </SelectTrigger>
            <SelectContent>
              {baseOptions.map(({ value, label }) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      <div className="space-y-3">
        <FormError message={addToCartError} />
        <AddToCartButton
          onClick={handleAddToCart}
          isOutOfStock={product.stock === 0}
          canAddMore={canAddToCart(product)}
          disabled={isFlowerEssence && !selectedBase}
          className="w-full transform shadow-lg transition-all duration-300 hover:scale-105 hover:shadow-xl disabled:hover:scale-100"
        />
      </div>
    </>
  );
}

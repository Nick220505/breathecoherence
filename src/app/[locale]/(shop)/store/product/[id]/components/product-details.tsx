'use client';

import Image from 'next/image';
import { useId, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { FormError } from '@/components/form-error';
import { useCart } from '@/components/providers/cart-provider';
import { StockStatusBadge } from '@/components/stock-status-badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { FLOWER_ESSENCE_SLUG } from '@/features/categories/constants';
import type { LocalizedProduct } from '@/features/products/types';
import {
  type CustomBlendBase,
  customBlendBaseEnum,
} from '@/features/products/validators';
import { Link } from '@/i18n/navigation';
import { formatMoney } from '@/lib/money';

import { AddToCartButton } from './add-to-cart-button';

interface ProductDetailsProps {
  product: LocalizedProduct;
}

export function ProductDetails({ product }: Readonly<ProductDetailsProps>) {
  const t = useTranslations('ProductDetails');
  const locale = useLocale();
  const { addToCart, canAddToCart } = useCart();
  const [selectedBase, setSelectedBase] = useState<CustomBlendBase>();
  const baseId = useId();
  const [isAdding, setIsAdding] = useState(false);
  const [addToCartError, setAddToCartError] = useState<string>('');

  const isFlowerEssence = product.category?.slug === FLOWER_ESSENCE_SLUG;
  const isOutOfStock = product.stock === 0;
  const canAddMore = canAddToCart(product);
  const baseOptions = [
    { value: 'brandy', label: t('base.brandy') },
    { value: 'water', label: t('base.water') },
  ];

  const handleAddToCart = () => {
    setIsAdding(true);
    setAddToCartError('');

    try {
      if (!addToCart({ ...product, base: selectedBase })) {
        setAddToCartError(t('outOfStock'));
      }
    } finally {
      setIsAdding(false);
    }
  };

  return (
    <div className="from-background via-background/80 to-background min-h-screen bg-linear-to-b">
      <div className="container mx-auto px-4 py-12">
        <div className="enter-from-left">
          <Link
            href="/store"
            className="text-muted-foreground hover:text-foreground mb-8 inline-flex items-center gap-2 transition-colors"
          >
            <ArrowLeft className="size-4" />
            {t('backToStore')}
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-12 lg:grid-cols-2">
          <div className="lg:sticky lg:top-8">
            <div className="group relative aspect-square overflow-hidden rounded-2xl border-2 border-dashed">
              {product.imageUrl ? (
                <Image
                  src={product.imageUrl}
                  alt={product.name}
                  fill
                  className="transform object-cover transition-transform duration-500 group-hover:scale-105"
                  preload
                  sizes="(max-width: 768px) 100vw, 50vw"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center">
                  <div className="text-muted-foreground/50 h-16 w-16">
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <rect width="18" height="18" x="3" y="3" rx="2" ry="2" />
                      <circle cx="9" cy="9" r="2" />
                      <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
                    </svg>
                  </div>
                </div>
              )}
              <div className="absolute inset-0 bg-linear-to-t from-black/20 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
            </div>
          </div>

          <div className="space-y-8">
            <div className="space-y-4">
              {product.category && (
                <div className="enter-rise animation-delay-200">
                  <div className="bg-primary/10 text-brand inline-flex items-center rounded-full px-3 py-1 text-sm font-medium">
                    {product.category.name}
                  </div>
                </div>
              )}
              <h1 className="enter-rise animation-delay-300 text-brand-gradient py-1 text-4xl leading-tight font-bold md:text-5xl md:leading-tight">
                {product.name}
              </h1>
              <p className="enter-rise animation-delay-400 text-brand text-3xl font-bold">
                {formatMoney(product.priceCents, locale)}
              </p>
              <div className="enter-rise animation-delay-450">
                <StockStatusBadge
                  stock={product.stock}
                  minStock={product.minStock}
                />
              </div>
            </div>

            <div className="enter-rise animation-delay-500 prose prose-gray dark:prose-invert max-w-none">
              <p className="text-muted-foreground text-lg leading-relaxed">
                {product.description}
              </p>
            </div>

            {isFlowerEssence && (
              <div className="enter-rise animation-delay-600 border-brand-500/10 space-y-4 rounded-xl border bg-white/5 p-6 backdrop-blur-xs dark:bg-white/5">
                <div>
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
              </div>
            )}

            <div className="enter-rise animation-delay-700 space-y-3">
              <FormError message={addToCartError} />
              <AddToCartButton
                onClick={handleAddToCart}
                isAdding={isAdding}
                isOutOfStock={isOutOfStock}
                canAddMore={canAddMore}
                disabled={isFlowerEssence && !selectedBase}
                className="w-full transform shadow-lg transition-all duration-300 hover:scale-105 hover:shadow-xl disabled:hover:scale-100"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

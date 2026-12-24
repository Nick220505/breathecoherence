'use client';

import Image from 'next/image';
import { useId, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { motion } from 'motion/react';
import { useLocale, useTranslations } from 'next-intl';

import { useCart } from '@/components/providers/cart-provider';
import { AddToCartButton } from '@/components/ui/add-to-cart-button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { StockStatusBadge } from '@/components/ui/stock-status-badge';
import { FLOWER_ESSENCE_SLUG } from '@/features/categories/constants';
import type { LocalizedProduct } from '@/features/products/types';
import {
  type CustomBlendBase,
  customBlendBaseEnum,
} from '@/features/products/validators';
import { Link } from '@/i18n/navigation';
import { formatMoney } from '@/lib/money';

const fadeInUp = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.5 },
};

const fadeIn = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  transition: { duration: 0.5 },
};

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

  const hasImage =
    typeof product.imageBase64 === 'string' &&
    product.imageBase64.trim() !== '';

  const isFlowerEssence = product.category?.slug === FLOWER_ESSENCE_SLUG;
  const isOutOfStock = product.stock === 0;
  const canAddMore = canAddToCart(product);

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
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5 }}
        >
          <Link
            href="/store"
            className="mb-8 inline-flex items-center text-gray-600 transition-colors hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-200"
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            {t('backToStore')}
          </Link>
        </motion.div>

        <div className="grid grid-cols-1 gap-12 lg:grid-cols-2">
          <motion.div
            className="lg:sticky lg:top-8"
            variants={fadeIn}
            initial="initial"
            animate="animate"
          >
            <div className="group relative aspect-square overflow-hidden rounded-2xl border-2 border-dashed">
              {hasImage && product.imageBase64 ? (
                <Image
                  src={product.imageBase64}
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
          </motion.div>

          <motion.div
            className="space-y-8"
            variants={fadeInUp}
            initial="initial"
            animate="animate"
          >
            <div className="space-y-4">
              {product.category && (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.2 }}
                >
                  <div className="bg-primary/10 text-primary inline-flex items-center rounded-full px-3 py-1 text-sm font-medium">
                    {product.category.name}
                  </div>
                </motion.div>
              )}
              <motion.h1
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
                className="bg-linear-to-r from-purple-600 to-blue-600 bg-clip-text py-1 text-4xl leading-tight font-bold text-transparent md:text-5xl md:leading-tight dark:from-purple-400 dark:to-blue-400"
              >
                {product.name}
              </motion.h1>
              <motion.p
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 }}
                className="text-primary text-3xl font-bold"
              >
                {formatMoney(product.priceCents, locale)}
              </motion.p>
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.45 }}
              >
                <StockStatusBadge
                  stock={product.stock}
                  minStock={product.minStock}
                />
              </motion.div>
            </div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5 }}
              className="prose prose-gray dark:prose-invert max-w-none"
            >
              <p className="text-lg leading-relaxed text-gray-600 dark:text-gray-300">
                {product.description}
              </p>
            </motion.div>

            {isFlowerEssence && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.6 }}
                className="space-y-4 rounded-xl border border-purple-500/10 bg-white/5 p-6 backdrop-blur-xs dark:bg-white/5"
              >
                <div className="space-y-2">
                  <label
                    htmlFor={baseId}
                    className="text-sm font-medium text-gray-900 dark:text-gray-100"
                  >
                    {t('base.label')}
                    <span className="ml-1 text-red-500">*</span>
                  </label>
                  <Select
                    onValueChange={(value: string) => {
                      const { data } = customBlendBaseEnum.safeParse(value);
                      if (data) setSelectedBase(data);
                    }}
                    value={selectedBase ?? ''}
                  >
                    <SelectTrigger id={baseId} className="w-full">
                      <SelectValue placeholder={t('selectOption')} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="brandy">{t('base.brandy')}</SelectItem>
                      <SelectItem value="water">{t('base.water')}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </motion.div>
            )}

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.7 }}
              className="space-y-3"
            >
              {addToCartError && (
                <div className="rounded-lg bg-red-50 p-3 text-sm text-red-800 dark:bg-red-900/20 dark:text-red-400">
                  {addToCartError}
                </div>
              )}
              <AddToCartButton
                onClick={handleAddToCart}
                isAdding={isAdding}
                isOutOfStock={isOutOfStock}
                canAddMore={canAddMore}
                disabled={isFlowerEssence && !selectedBase}
                className="w-full transform bg-linear-to-r from-purple-600 to-blue-600 text-white shadow-lg transition-all duration-300 hover:scale-105 hover:from-purple-700 hover:to-blue-700 hover:shadow-xl disabled:from-gray-400 disabled:to-gray-500 disabled:hover:scale-100"
              />
            </motion.div>
          </motion.div>
        </div>
      </div>
    </div>
  );
}

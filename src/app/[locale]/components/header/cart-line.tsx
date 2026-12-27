'use client';

import { useId, useRef } from 'react';
import { Minus, Plus, Trash2 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { OrderItemName } from '@/components/order-item-name';
import { ProductImage } from '@/components/product-image';
import { Button } from '@/components/ui/button';
import {
  getCartLineId,
  getEssenceNames,
  getLineBase,
} from '@/features/products/cart-lines';
import type { CartItem } from '@/features/products/types';
import { useCart } from '@/features/products/use-cart';
import { playLeaveAnimation } from '@/lib/leave-animation';
import { formatMoney } from '@/lib/money';

interface CartLineProps {
  item: CartItem;
}

export function CartLine({ item }: Readonly<CartLineProps>) {
  const t = useTranslations('CartLine');
  const locale = useLocale();
  const limitId = useId();
  const lineRef = useRef<HTMLLIElement>(null);
  const { canAddToCart, removeFromCart, updateQuantity } = useCart();
  const lineId = getCartLineId(item);
  const base = getLineBase(item);
  const essenceNames = getEssenceNames(item);
  const isAtLimit = !canAddToCart(item);

  const name = essenceNames
    ? t('customBlend', { essences: essenceNames.join(', ') })
    : item.name;
  const accessibleName = base
    ? t('nameWithBase', { name, base: t(`base.${base}`) })
    : name;

  const handleRemove = async () => {
    await playLeaveAnimation(lineRef.current);
    removeFromCart(lineId);
  };

  return (
    <li ref={lineRef} className="leave-collapse">
      <div className="min-h-0 overflow-hidden">
        <div className="flex gap-4 py-5">
          <ProductImage
            productId={item.id}
            imageUrl={item.imageUrl}
            isEssence={base !== null}
            alt={accessibleName}
            sizes="88px"
            className="size-22"
          />
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <div className="flex items-start justify-between gap-3">
              <h3 className="leading-snug font-medium">
                <OrderItemName
                  item={{ productName: item.name, essenceNames, base }}
                />
              </h3>
              <p className="text-right font-medium tabular-nums">
                {formatMoney(item.priceCents * item.quantity, locale)}
                {item.quantity > 1 && (
                  <span className="text-muted-foreground block text-xs font-normal">
                    {t('unitPrice', {
                      price: formatMoney(item.priceCents, locale),
                    })}
                  </span>
                )}
              </p>
            </div>
            <div className="mt-auto flex items-center justify-between">
              <div className="border-input flex items-center rounded-full border">
                <Button
                  variant="ghost"
                  size="icon-sm"
                  disabled={item.quantity <= 1}
                  aria-label={t('decreaseQuantity', { name: accessibleName })}
                  onClick={() => updateQuantity(lineId, item.quantity - 1)}
                >
                  <Minus />
                </Button>
                <span className="min-w-7 text-center text-sm font-medium tabular-nums">
                  {item.quantity}
                </span>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  disabled={isAtLimit}
                  aria-describedby={isAtLimit ? limitId : undefined}
                  aria-label={t('increaseQuantity', { name: accessibleName })}
                  onClick={() => updateQuantity(lineId, item.quantity + 1)}
                >
                  <Plus />
                </Button>
              </div>
              <Button
                variant="ghost"
                size="icon-sm"
                className="text-muted-foreground hover:text-destructive"
                aria-label={t('removeItem', { name: accessibleName })}
                onClick={handleRemove}
              >
                <Trash2 />
              </Button>
            </div>
            {isAtLimit && (
              <p id={limitId} className="text-muted-foreground text-sm">
                {t('quantityLimit')}
              </p>
            )}
          </div>
        </div>
      </div>
    </li>
  );
}

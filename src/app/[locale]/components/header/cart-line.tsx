'use client';

import Image from 'next/image';
import { useId, useRef } from 'react';
import { Trash2 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { OrderItemName } from '@/components/order-item-name';
import { useCart } from '@/components/providers/cart-provider';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  getCartLineId,
  getEssenceNames,
  getLineBase,
} from '@/features/products/cart-lines';
import type { CartItem } from '@/features/products/types';
import { playLeaveAnimation } from '@/lib/leave-animation';
import { formatMoney } from '@/lib/money';

interface CartLineProps {
  item: CartItem;
}

export function CartLine({ item }: Readonly<CartLineProps>) {
  const t = useTranslations('CartLine');
  const locale = useLocale();
  const limitId = useId();
  const lineRef = useRef<HTMLDivElement>(null);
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
    <div ref={lineRef} className="leave-collapse">
      <div className="min-h-0 overflow-hidden">
        <div className="pb-4">
          <Card className="bg-card/50 p-4 transition-shadow duration-300 hover:shadow-lg">
            <div className="flex gap-4">
              <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-lg border-2 border-dashed">
                {item.imageUrl ? (
                  <Image
                    src={item.imageUrl}
                    alt={accessibleName}
                    fill
                    sizes="80px"
                    className="object-cover transition-transform duration-300 hover:scale-110"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center">
                    <div className="text-muted-foreground/50 h-8 w-8">
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                      >
                        <rect
                          width="18"
                          height="18"
                          x="3"
                          y="3"
                          rx="2"
                          ry="2"
                        />
                        <circle cx="9" cy="9" r="2" />
                        <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
                      </svg>
                    </div>
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex h-full flex-col">
                  <div className="flex-1">
                    <h3 className="font-medium">
                      <OrderItemName
                        item={{ productName: item.name, essenceNames, base }}
                      />
                    </h3>
                    <p className="text-muted-foreground mt-1 text-sm">
                      {formatMoney(item.priceCents, locale)}
                    </p>
                  </div>
                  <div className="mt-2 flex items-center justify-between">
                    <div className="flex items-center gap-1">
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-8 w-8"
                        disabled={item.quantity <= 1}
                        aria-label={t('decreaseQuantity', {
                          name: accessibleName,
                        })}
                        onClick={() =>
                          updateQuantity(lineId, item.quantity - 1)
                        }
                      >
                        -
                      </Button>
                      <span className="w-8 text-center">{item.quantity}</span>
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-8 w-8"
                        disabled={isAtLimit}
                        aria-describedby={isAtLimit ? limitId : undefined}
                        aria-label={t('increaseQuantity', {
                          name: accessibleName,
                        })}
                        onClick={() =>
                          updateQuantity(lineId, item.quantity + 1)
                        }
                      >
                        +
                      </Button>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-destructive hover:bg-destructive/10 hover:text-destructive h-8 w-8"
                      aria-label={t('removeItem', { name: accessibleName })}
                      onClick={handleRemove}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                  {isAtLimit && (
                    <p
                      id={limitId}
                      className="text-muted-foreground mt-2 text-sm"
                    >
                      {t('quantityLimit')}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

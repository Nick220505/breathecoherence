'use client';

import { AlertCircle } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { OrderItemName } from '@/components/order-item-name';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { useCart } from '@/features/products/use-cart';
import type { CartChange } from '@/features/products/validators';
import { formatMoney } from '@/lib/money';

interface CartChangesNoticeProps {
  onDismiss?: () => void;
  className?: string;
}

export function CartChangesNotice({
  onDismiss,
  className,
}: Readonly<CartChangesNoticeProps>) {
  const t = useTranslations('CartChangesNotice');
  const locale = useLocale();
  const { cartChanges, dismissCartChanges } = useCart();

  const renderChange = ({
    kind,
    name,
    essenceNames,
    base,
    quantity,
    priceCents,
  }: CartChange) =>
    t.rich(`change.${kind}`, {
      item: () => (
        <strong>
          <OrderItemName
            item={{ productName: name, essenceNames, base }}
            isInline
          />
        </strong>
      ),
      quantity,
      price: formatMoney(priceCents, locale),
    });

  const handleDismiss = () => {
    dismissCartChanges();
    onDismiss?.();
  };

  if (cartChanges.length === 0) return null;

  return (
    <Alert role="status" className={className}>
      <AlertCircle />
      <AlertDescription className="text-foreground gap-2">
        <p className="font-medium">{t('title')}</p>
        <ul className="list-disc space-y-1 pl-4">
          {cartChanges.map((change) => (
            <li key={`${change.lineId}-${change.kind}`}>
              {renderChange(change)}
            </li>
          ))}
        </ul>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={handleDismiss}
        >
          {t('dismiss')}
        </Button>
      </AlertDescription>
    </Alert>
  );
}

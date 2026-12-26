import { ShoppingBag } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';

interface AddToCartButtonProps {
  isOutOfStock: boolean;
  canAddMore: boolean;
  onClick: () => void;
  className?: string;
}

export function AddToCartButton({
  isOutOfStock,
  canAddMore,
  onClick,
  className,
}: Readonly<AddToCartButtonProps>) {
  const t = useTranslations('AddToCartButton');

  const isButtonDisabled = isOutOfStock || !canAddMore;

  return (
    <Button
      onClick={onClick}
      disabled={isButtonDisabled}
      className={className}
      size="lg"
    >
      {isOutOfStock ? (
        t('outOfStock')
      ) : !canAddMore ? (
        t('maxQuantityReached')
      ) : (
        <>
          <ShoppingBag />
          {t('addToCart')}
        </>
      )}
    </Button>
  );
}

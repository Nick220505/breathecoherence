import { ShoppingCart } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';

interface AddToCartButtonProps {
  isOutOfStock: boolean;
  canAddMore: boolean;
  onClick: () => void;
  disabled?: boolean;
  className?: string;
}

export function AddToCartButton({
  isOutOfStock,
  canAddMore,
  onClick,
  disabled = false,
  className,
}: Readonly<AddToCartButtonProps>) {
  const t = useTranslations('AddToCartButton');

  const isButtonDisabled = disabled || isOutOfStock || !canAddMore;

  return (
    <Button
      variant="brand"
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
          <ShoppingCart />
          {t('addToCart')}
        </>
      )}
    </Button>
  );
}

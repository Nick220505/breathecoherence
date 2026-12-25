import { Loader2, ShoppingCart } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';

interface AddToCartButtonProps {
  isAdding: boolean;
  isOutOfStock: boolean;
  canAddMore: boolean;
  onClick: () => void;
  disabled?: boolean;
  className?: string;
}

export function AddToCartButton({
  isAdding,
  isOutOfStock,
  canAddMore,
  onClick,
  disabled = false,
  className,
}: Readonly<AddToCartButtonProps>) {
  const t = useTranslations('AddToCartButton');

  const isButtonDisabled = disabled || isAdding || isOutOfStock || !canAddMore;

  return (
    <Button
      variant="brand"
      onClick={onClick}
      disabled={isButtonDisabled}
      className={className}
      size="lg"
    >
      {isAdding ? (
        <>
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          {t('addingToCart')}
        </>
      ) : isOutOfStock ? (
        t('outOfStock')
      ) : !canAddMore ? (
        t('maxQuantityReached')
      ) : (
        <>
          <ShoppingCart className="mr-2 h-4 w-4" />
          {t('addToCart')}
        </>
      )}
    </Button>
  );
}

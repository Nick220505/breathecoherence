import { ShoppingCart } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';

import { Spinner } from '@/components/ui/spinner';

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
          <Spinner className="mr-2" />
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

import { useId } from 'react';
import { Check } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { ProductImage } from '@/components/product-image';
import type { ProductWithCategory } from '@/features/products/types';
import { cn } from '@/lib/utils';

interface EssenceOptionProps {
  essence: ProductWithCategory;
  isSelected: boolean;
  isDisabled: boolean;
  onToggle: () => void;
}

export function EssenceOption({
  essence: { id, name, description, imageUrl, stock },
  isSelected,
  isDisabled,
  onToggle,
}: Readonly<EssenceOptionProps>) {
  const t = useTranslations('EssenceOption');
  const descriptionId = useId();

  return (
    <button
      type="button"
      aria-pressed={isSelected}
      aria-label={stock === 0 ? t('outOfStock', { name }) : name}
      aria-describedby={descriptionId}
      disabled={isDisabled}
      onClick={onToggle}
      className={cn(
        'focus-visible:ring-ring/50 bg-card flex w-full items-center gap-3 rounded-xl border p-2.5 pr-4 text-left transition-colors outline-none focus-visible:ring-[3px]',
        isSelected
          ? 'border-primary bg-primary/5 ring-primary ring-1'
          : 'enabled:hover:border-input enabled:hover:bg-accent/60',
        isDisabled && 'opacity-55',
      )}
    >
      <ProductImage
        productId={id}
        imageUrl={imageUrl}
        isEssence
        sizes="56px"
        className="size-14 rounded-lg"
      />
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-2 font-medium">
          {name}
          {stock === 0 && (
            <span className="text-muted-foreground text-xs font-normal">
              {t('soldOut')}
            </span>
          )}
        </span>
        <span
          id={descriptionId}
          className="text-muted-foreground line-clamp-2 text-sm leading-snug"
        >
          {description}
        </span>
      </span>
      <span
        className={cn(
          'flex size-5 shrink-0 items-center justify-center rounded-full border [&_svg]:size-3.5',
          isSelected
            ? 'border-primary bg-primary text-primary-foreground'
            : 'border-input',
        )}
      >
        {isSelected && <Check />}
      </span>
    </button>
  );
}

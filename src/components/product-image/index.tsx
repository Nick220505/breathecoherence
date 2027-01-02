import Image from 'next/image';

import { cn } from '@/lib/utils';

import { FlowerFigure } from './flower-figure';
import { GeometryFigure } from './geometry-figure';

interface ProductImageProps {
  productId: string;
  imageUrl: string | null;
  isEssence: boolean;
  alt?: string;
  sizes: string;
  preload?: boolean;
  className?: string;
}

export function ProductImage({
  productId,
  imageUrl,
  isEssence,
  alt = '',
  sizes,
  preload,
  className,
}: Readonly<ProductImageProps>) {
  const Figure = isEssence ? FlowerFigure : GeometryFigure;

  return (
    <div
      className={cn(
        'bg-muted relative aspect-square shrink-0 overflow-hidden rounded-xl',
        className,
      )}
    >
      {imageUrl ? (
        <Image
          src={imageUrl}
          alt={alt}
          fill
          sizes={sizes}
          preload={preload}
          className="object-cover"
        />
      ) : (
        <Figure productId={productId} />
      )}
    </div>
  );
}

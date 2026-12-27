import { getPetalColor } from '@/components/product-image/petal-color';
import type { CustomBlendBase } from '@/features/products/validators';
import { getSeedOfLifeCenters } from '@/lib/geometry';
import { cn } from '@/lib/utils';

const CIRCLE_RADIUS = 62;
const CIRCLES = getSeedOfLifeCenters(CIRCLE_RADIUS);

interface BlendFigureProps {
  base: CustomBlendBase | null;
  essenceIds: string[];
  className?: string;
}

export function BlendFigure({
  base,
  essenceIds,
  className,
}: Readonly<BlendFigureProps>) {
  return (
    <svg
      viewBox="-150 -150 300 300"
      fill="none"
      stroke="currentColor"
      aria-hidden="true"
      className={cn('text-brand-accent-100', className)}
    >
      <circle r="140" strokeWidth="0.75" opacity="0.4" />
      <circle
        r="132"
        strokeWidth="1.25"
        className={cn(
          'transition-[fill] duration-700',
          base === null && 'fill-transparent',
          base === 'brandy' && 'fill-pollen/25',
          base === 'water' && 'fill-brand-300/25',
        )}
      />
      {CIRCLES.map(({ x, y }, index) => {
        const essenceId = essenceIds[index];

        return (
          <circle
            key={`${x}:${y}`}
            cx={x}
            cy={y}
            r={CIRCLE_RADIUS}
            strokeWidth="1.25"
            fill={essenceId ? getPetalColor(essenceId) : 'transparent'}
            fillOpacity="0.6"
            className="transition-[fill] duration-700"
          />
        );
      })}
    </svg>
  );
}

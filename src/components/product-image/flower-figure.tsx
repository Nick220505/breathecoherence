import { getPetalPath, getTextSeed } from '@/lib/geometry';

import { getPetalColor } from './petal-color';

const PETAL_COUNTS = [5, 6, 7, 8, 10, 12];
const PETAL_WIDTHS = [58, 48, 40];

interface FlowerFigureProps {
  productId: string;
}

export function FlowerFigure({ productId }: Readonly<FlowerFigureProps>) {
  const seed = getTextSeed(productId);
  const petalCount = PETAL_COUNTS[seed % PETAL_COUNTS.length];
  const petalWidth =
    PETAL_WIDTHS[Math.floor(seed / 36) % PETAL_WIDTHS.length] *
    (6 / petalCount + 0.35);
  const petal = getPetalColor(productId);
  const petalAngles = Array.from(
    { length: petalCount },
    (_, index) => (360 / petalCount) * index,
  );

  return (
    <svg
      viewBox="-100 -100 200 200"
      aria-hidden="true"
      className="size-full"
      style={{
        backgroundColor: `color-mix(in oklch, ${petal} 16%, var(--card))`,
      }}
    >
      <circle
        r="84"
        fill="none"
        stroke={petal}
        strokeWidth="0.75"
        opacity="0.5"
      />
      <g fill={petal} fillOpacity="0.42" stroke={petal} strokeWidth="0.75">
        {petalAngles.map((angle) => (
          <path
            key={angle}
            d={getPetalPath(76, petalWidth)}
            transform={`rotate(${angle})`}
          />
        ))}
      </g>
      <g fill={petal} fillOpacity="0.5">
        {petalAngles.map((angle) => (
          <path
            key={angle}
            d={getPetalPath(42, petalWidth * 0.6)}
            transform={`rotate(${angle + 180 / petalCount})`}
          />
        ))}
      </g>
      <circle r="9" className="fill-pollen" />
    </svg>
  );
}

import { getRingPoints, getStarPath, getTextSeed } from '@/lib/geometry';

const CIRCLE_COUNTS = [6, 8, 9, 10, 12, 16];
const CIRCLE_REACHES = [0.5, 0.58, 0.66];
const FIGURE_RADIUS = 78;

interface GeometryFigureProps {
  productId: string;
}

export function GeometryFigure({ productId }: Readonly<GeometryFigureProps>) {
  const seed = getTextSeed(productId);
  const circleCount = CIRCLE_COUNTS[seed % CIRCLE_COUNTS.length];
  const reach =
    CIRCLE_REACHES[
      Math.floor(seed / CIRCLE_COUNTS.length) % CIRCLE_REACHES.length
    ];
  const circleRadius = Math.round(FIGURE_RADIUS * reach);
  const centers = getRingPoints(circleCount, FIGURE_RADIUS - circleRadius);
  const corners = getRingPoints(circleCount, FIGURE_RADIUS);

  return (
    <svg
      viewBox="-100 -100 200 200"
      fill="none"
      stroke="currentColor"
      aria-hidden="true"
      className="bg-brand-900 text-brand-200 size-full"
    >
      <circle r="92" strokeWidth="0.5" opacity="0.4" />
      <circle r={FIGURE_RADIUS} strokeWidth="1" opacity="0.7" />
      <g strokeWidth="0.9">
        {centers.map((center) => (
          <circle
            key={`${center.x}:${center.y}`}
            cx={center.x}
            cy={center.y}
            r={circleRadius}
          />
        ))}
      </g>
      <path
        d={getStarPath(corners, Math.floor(circleCount / 3))}
        strokeWidth="0.5"
        className="text-pollen"
        opacity="0.75"
      />
      <g fill="currentColor" stroke="none" className="text-pollen">
        {corners.map((corner) => (
          <circle
            key={`${corner.x}:${corner.y}`}
            cx={corner.x}
            cy={corner.y}
            r="1.8"
          />
        ))}
      </g>
    </svg>
  );
}

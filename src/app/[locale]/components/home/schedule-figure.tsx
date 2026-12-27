import { getRingPoints } from '@/lib/geometry';

const HOUR_MARKS = getRingPoints(12, 72);

export function ScheduleFigure() {
  return (
    <svg
      viewBox="-100 -100 200 200"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      aria-hidden="true"
      className="bg-brand-accent-100 text-brand-accent-800 dark:bg-brand-accent-900 dark:text-brand-accent-200 size-full"
    >
      <circle r="84" strokeWidth="1" opacity="0.5" />
      {HOUR_MARKS.map(({ x, y }, index) => (
        <circle
          key={`${x}:${y}`}
          cx={x}
          cy={y}
          r={index % 3 === 0 ? 4 : 2}
          fill="currentColor"
          stroke="none"
        />
      ))}
      <path
        d="M0 -72A72 72 0 0 1 36 -62.35L0 0Z"
        className="fill-pollen"
        stroke="none"
        opacity="0.8"
      />
      <path d="M0 0V-54M0 0L26 -15" strokeWidth="2.5" />
      <circle r="4.5" fill="currentColor" stroke="none" />
    </svg>
  );
}

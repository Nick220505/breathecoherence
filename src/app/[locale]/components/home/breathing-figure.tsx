'use client';

import { useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { getFlowerOfLifeCenters } from '@/lib/geometry';
import { cn } from '@/lib/utils';

const CIRCLE_RADIUS = 58;
const CIRCLES = getFlowerOfLifeCenters(CIRCLE_RADIUS).map(({ x, y }) => ({
  id: `${x}:${y}`,
  position: {
    '--x': `${x}px`,
    '--y': `${y}px`,
    transform: 'translate(var(--x), var(--y))',
  },
}));

export function BreathingFigure() {
  const t = useTranslations('BreathingFigure');
  const [isPaused, setIsPaused] = useState(false);

  return (
    <div
      className={cn(
        'mx-auto flex w-full max-w-md flex-col items-center gap-5 lg:max-w-none',
        isPaused && '**:[animation-play-state:paused]',
      )}
    >
      <svg
        viewBox="-190 -190 380 380"
        fill="none"
        stroke="currentColor"
        aria-hidden="true"
        className="text-brand w-full max-w-lg"
      >
        <circle r="184" strokeWidth="0.75" opacity="0.25" />
        <circle r="177" strokeWidth="1.25" opacity="0.5" />
        <g strokeWidth="1.1" className="fill-primary/5">
          {CIRCLES.map(({ id, position }) => (
            <circle
              key={id}
              r={CIRCLE_RADIUS}
              style={position}
              className="motion-safe:animate-breathe"
            />
          ))}
        </g>
        <circle r="4" className="fill-pollen" stroke="none" />
      </svg>
      <div className="flex items-center gap-3 motion-reduce:hidden">
        <p
          aria-hidden="true"
          className="font-heading grid text-lg *:col-start-1 *:row-start-1"
        >
          <span className="animate-breathe-in-label">{t('breatheIn')}</span>
          <span className="animate-breathe-out-label">{t('breatheOut')}</span>
        </p>
        <Button
          variant="outline"
          size="icon-sm"
          aria-label={isPaused ? t('play') : t('pause')}
          onClick={() => setIsPaused(!isPaused)}
        >
          {isPaused ? <Play /> : <Pause />}
        </Button>
      </div>
    </div>
  );
}

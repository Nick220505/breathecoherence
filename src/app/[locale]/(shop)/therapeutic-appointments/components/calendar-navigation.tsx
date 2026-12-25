import type { ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

import { Button } from '@/components/ui/button';

interface CalendarNavigationProps {
  previousLabel: string;
  nextLabel: string;
  isPreviousDisabled?: boolean;
  isNextDisabled?: boolean;
  onPrevious: () => void;
  onNext: () => void;
  children: ReactNode;
}

export function CalendarNavigation({
  previousLabel,
  nextLabel,
  isPreviousDisabled = false,
  isNextDisabled = false,
  onPrevious,
  onNext,
  children,
}: Readonly<CalendarNavigationProps>) {
  return (
    <div className="flex items-center justify-between gap-4">
      <Button
        variant="outline"
        size="icon"
        aria-label={previousLabel}
        disabled={isPreviousDisabled}
        onClick={onPrevious}
      >
        <ChevronLeft className="h-4 w-4" />
      </Button>
      {children}
      <Button
        variant="outline"
        size="icon"
        aria-label={nextLabel}
        disabled={isNextDisabled}
        onClick={onNext}
      >
        <ChevronRight className="h-4 w-4" />
      </Button>
    </div>
  );
}

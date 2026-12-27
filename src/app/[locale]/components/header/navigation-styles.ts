import { cn } from '@/lib/utils';

export function getNavigationLinkClassName(isActive = false): string {
  return cn(
    'focus-visible:ring-ring/50 relative flex items-center gap-2 rounded-lg px-3 py-3 text-lg font-medium transition-colors outline-none focus-visible:ring-[3px]',
    'lg:py-2 lg:text-[0.9375rem] lg:whitespace-nowrap',
    isActive
      ? 'text-brand bg-primary/8 lg:after:bg-primary lg:bg-transparent lg:after:absolute lg:after:inset-x-3 lg:after:-bottom-[0.8125rem] lg:after:h-0.5 lg:after:rounded-full'
      : 'text-foreground/80 hover:text-foreground hover:bg-accent',
  );
}

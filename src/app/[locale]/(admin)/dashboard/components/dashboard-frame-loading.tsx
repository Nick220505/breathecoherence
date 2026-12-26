import { Skeleton } from '@/components/ui/skeleton';

export function DashboardFrameLoading() {
  return (
    <div data-dashboard className="flex max-md:flex-col">
      <div className="h-15 shrink-0 max-md:border-b md:h-[calc(100dvh-4rem)] md:w-56 md:border-r lg:w-64" />
      <div className="mx-auto w-full max-w-7xl min-w-0 flex-1 space-y-8 px-4 py-8 sm:px-6 lg:px-10 lg:py-10">
        <Skeleton className="h-10 w-56" />
        <Skeleton className="h-96 w-full rounded-2xl" />
      </div>
    </div>
  );
}

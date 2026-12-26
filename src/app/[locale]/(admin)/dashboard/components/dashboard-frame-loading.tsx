import { Skeleton } from '@/components/ui/skeleton';

export function DashboardFrameLoading() {
  return (
    <div className="min-h-screen w-full">
      <div className="bg-muted/40 hidden border-r md:fixed md:top-16 md:left-0 md:block md:h-[calc(100vh-4rem)] md:w-[220px] lg:w-[280px]" />
      <div className="space-y-6 p-4 pt-16 md:ml-[220px] md:pt-4 lg:ml-[280px] lg:p-6">
        <Skeleton className="h-9 w-56" />
        <Skeleton className="h-96 w-full" />
      </div>
    </div>
  );
}

import { Skeleton } from '@/components/ui/skeleton';

export function DashboardCardSkeleton() {
  return (
    <div className="bg-card flex flex-col justify-between gap-4 rounded-2xl border p-5">
      <Skeleton className="h-5 w-24" />
      <Skeleton className="h-9 w-12" />
    </div>
  );
}

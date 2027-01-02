import { Skeleton } from '@/components/ui/skeleton';

export function ProductSkeleton() {
  return (
    <div data-slot="product-skeleton" className="space-y-3">
      <Skeleton className="aspect-square w-full rounded-2xl" />
      <Skeleton className="h-5 w-3/4" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-5 w-16" />
    </div>
  );
}

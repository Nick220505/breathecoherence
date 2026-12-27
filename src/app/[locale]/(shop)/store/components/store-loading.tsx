import { Skeleton } from '@/components/ui/skeleton';

import { ProductSkeleton } from './product/product-skeleton';

const SKELETON_COUNT = 8;

export function StoreLoading() {
  return (
    <>
      <div className="space-y-6">
        <div className="space-y-3">
          <Skeleton className="h-10 w-full max-w-sm" />
          <Skeleton className="h-5 w-full max-w-2xl" />
        </div>
        <Skeleton className="h-10 w-full max-w-md rounded-full" />
      </div>
      <Skeleton className="h-11 w-full" />
      <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-6">
        {Array.from({ length: SKELETON_COUNT }, (_, index) => (
          <ProductSkeleton key={index} />
        ))}
      </div>
    </>
  );
}

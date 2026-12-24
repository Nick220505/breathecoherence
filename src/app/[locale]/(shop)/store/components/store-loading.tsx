import { Skeleton } from '@/components/ui/skeleton';

import { StoreContent } from './store-content';

export function StoreLoading() {
  return (
    <>
      <div className="flex flex-col items-center space-y-6 py-12">
        <Skeleton className="h-16 w-full max-w-xl" />
        <Skeleton className="h-1 w-24" />
        <Skeleton className="h-7 w-full max-w-2xl" />
      </div>
      <StoreContent products={[]} isLoading />
    </>
  );
}

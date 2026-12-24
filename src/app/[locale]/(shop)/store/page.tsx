import { Suspense } from 'react';

import {
  StoreCatalog,
  type StoreSearchParams,
} from './components/store-catalog';
import { StoreLoading } from './components/store-loading';

interface PageProps {
  searchParams?: Promise<StoreSearchParams>;
}

export default function StorePage({ searchParams }: Readonly<PageProps>) {
  return (
    <div className="from-background via-background/80 to-background min-h-screen bg-linear-to-b">
      <div className="container mx-auto px-4 py-12">
        <div className="space-y-12">
          <Suspense fallback={<StoreLoading />}>
            <StoreCatalog searchParams={searchParams} />
          </Suspense>
        </div>
      </div>
    </div>
  );
}

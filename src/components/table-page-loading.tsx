import { PageHeader } from '@/components/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

interface TablePageLoadingProps {
  title: string;
}

export function TablePageLoading({ title }: Readonly<TablePageLoadingProps>) {
  return (
    <div className="space-y-8">
      <PageHeader title={title} />
      <Card className="py-2">
        <CardContent className="divide-y px-3">
          {Array.from({ length: 8 }, (_, index) => (
            <div key={index} className="flex items-center gap-6 px-3 py-4">
              <Skeleton className="h-5 flex-2" />
              <Skeleton className="h-5 flex-1" />
              <Skeleton className="h-5 flex-1 max-sm:hidden" />
              <Skeleton className="h-5 flex-1 max-lg:hidden" />
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

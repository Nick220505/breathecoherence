import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/navigation';

interface TablePaginationProps {
  pathname: '/dashboard/activity' | '/dashboard/orders' | '/dashboard/users';
  page: number;
  pageCount: number;
}

export function TablePagination({
  pathname,
  page,
  pageCount,
}: Readonly<TablePaginationProps>) {
  const t = useTranslations('TablePagination');

  if (pageCount === 1) return null;

  const previousContent = (
    <>
      <ChevronLeft className="h-4 w-4" />
      {t('previous')}
    </>
  );
  const nextContent = (
    <>
      {t('next')}
      <ChevronRight className="h-4 w-4" />
    </>
  );

  return (
    <nav
      aria-label={t('label')}
      className="flex items-center justify-between gap-4 pt-4"
    >
      {page > 1 ? (
        <Button variant="outline" size="sm" asChild>
          <Link href={{ pathname, query: { page: page - 1 } }}>
            {previousContent}
          </Link>
        </Button>
      ) : (
        <Button variant="outline" size="sm" disabled>
          {previousContent}
        </Button>
      )}
      <p className="text-muted-foreground text-sm">
        {t('position', { page, pageCount })}
      </p>
      {page < pageCount ? (
        <Button variant="outline" size="sm" asChild>
          <Link href={{ pathname, query: { page: page + 1 } }}>
            {nextContent}
          </Link>
        </Button>
      ) : (
        <Button variant="outline" size="sm" disabled>
          {nextContent}
        </Button>
      )}
    </nav>
  );
}

import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { activityService } from '@/features/activity/service';
import { hasPermission } from '@/features/auth/permissions';
import { authService } from '@/features/auth/service';
import { redirect } from '@/i18n/navigation';
import { pageNumberSchema } from '@/lib/pagination';

import { TablePagination } from '../components/table-pagination';
import { ActivityTable } from './components/activity-table';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('ActivityPage');

  return { title: t('title') };
}

interface ActivityPageProps {
  searchParams: Promise<{ page?: string | string[] }>;
}

export default async function ActivityPage({
  searchParams,
}: Readonly<ActivityPageProps>) {
  const t = await getTranslations('ActivityPage');
  const session = await authService.getSession();
  const locale = await getLocale();

  if (!hasPermission(session?.user.role, { activity: ['view'] })) {
    return redirect({ href: '/dashboard', locale });
  }

  const { page: requestedPage } = await searchParams;
  const {
    items: entries,
    page,
    pageCount,
  } = await activityService.getPage(pageNumberSchema.parse(requestedPage));

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h1>{t('title')}</h1>
        </CardTitle>
        <CardDescription>{t('description')}</CardDescription>
      </CardHeader>
      <CardContent>
        <ActivityTable entries={entries} />
        <TablePagination
          pathname="/dashboard/activity"
          page={page}
          pageCount={pageCount}
        />
      </CardContent>
    </Card>
  );
}

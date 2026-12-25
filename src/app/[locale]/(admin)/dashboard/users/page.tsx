import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { hasPermission } from '@/features/auth/permissions';
import { authService } from '@/features/auth/service';
import { userService } from '@/features/users/service';
import { redirect } from '@/i18n/navigation';
import { pageNumberSchema } from '@/lib/pagination';

import { TablePagination } from '../components/table-pagination';
import { CreateUserButton } from './components/create-user-button';
import { UserTable } from './components/user-table';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('UsersPage');

  return { title: t('title') };
}

interface UsersPageProps {
  searchParams: Promise<{ page?: string | string[] }>;
}

export default async function UsersPage({
  searchParams,
}: Readonly<UsersPageProps>) {
  const t = await getTranslations('UsersPage');
  const session = await authService.getSession();
  const locale = await getLocale();

  if (!hasPermission(session?.user.role, { user: ['update'] })) {
    return redirect({ href: '/dashboard', locale });
  }

  const { page: requestedPage } = await searchParams;
  const {
    items: users,
    page,
    pageCount,
  } = await userService.getPage(pageNumberSchema.parse(requestedPage));

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>
            <h1>{t('title')}</h1>
          </CardTitle>
          <CreateUserButton />
        </div>
      </CardHeader>
      <CardContent>
        <UserTable users={users} />
        <TablePagination
          pathname="/dashboard/users"
          page={page}
          pageCount={pageCount}
        />
      </CardContent>
    </Card>
  );
}

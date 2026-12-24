import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { authService } from '@/features/auth/service';
import { userService } from '@/features/users/service';
import { redirect } from '@/i18n/navigation';

import { CreateUserButton } from './components/create-user-button';
import { UserTable } from './components/user-table';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('UsersPage');

  return { title: t('title') };
}

export default async function UsersPage() {
  const t = await getTranslations('UsersPage');
  const session = await authService.getSession();
  const locale = await getLocale();

  if (session?.user?.role !== 'ADMIN') {
    return redirect({ href: '/dashboard', locale });
  }

  const users = await userService.getAll();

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
      </CardContent>
    </Card>
  );
}

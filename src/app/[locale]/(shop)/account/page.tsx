import { getLocale, getTranslations } from 'next-intl/server';

import { auth } from '@/auth';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { redirect } from '@/i18n/routing';

import { AccountForm } from './components/account-form';

export default async function AccountPage() {
  const session = await auth();

  if (!session?.user) {
    const locale = await getLocale();
    return redirect({ href: '/login', locale });
  }

  const t = await getTranslations('AccountPage');

  return (
    <div className="mx-auto max-w-2xl py-8">
      <Card>
        <CardHeader>
          <CardTitle>{t('title')}</CardTitle>
          <CardDescription>{t('description')}</CardDescription>
        </CardHeader>
        <CardContent>
          <AccountForm name={session.user.name} email={session.user.email} />
        </CardContent>
      </Card>
    </div>
  );
}

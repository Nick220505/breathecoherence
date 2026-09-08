import { getTranslations } from 'next-intl/server';

import { auth } from '@/auth';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { redirect } from '@/i18n/routing';

import AccountForm from './components/account-form';

export default async function AccountPage({
  params,
}: Readonly<{ params: Promise<{ locale: string }> }>) {
  const { locale } = await params;
  const session = await auth();

  if (!session?.user) {
    redirect({ href: '/login', locale });
    return null;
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

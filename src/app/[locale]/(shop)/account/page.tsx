import { getLocale, getTranslations } from 'next-intl/server';

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { authService } from '@/features/auth/service';
import { redirect } from '@/i18n/navigation';

import { AccountForm } from './components/account-form';
import { ChangeEmailSection } from './components/change-email-section';
import { ChangePasswordForm } from './components/change-password-form';

export default async function AccountPage() {
  const session = await authService.getSession();

  if (!session?.user) {
    const locale = await getLocale();
    return redirect({ href: '/login', locale });
  }

  const t = await getTranslations('AccountPage');

  return (
    <div className="mx-auto max-w-2xl space-y-6 py-8">
      <Card>
        <CardHeader>
          <CardTitle>{t('title')}</CardTitle>
          <CardDescription>{t('description')}</CardDescription>
        </CardHeader>
        <CardContent>
          <AccountForm name={session.user.name} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('emailTitle')}</CardTitle>
          <CardDescription>{t('emailDescription')}</CardDescription>
        </CardHeader>
        <CardContent>
          <ChangeEmailSection email={session.user.email} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('passwordTitle')}</CardTitle>
          <CardDescription>{t('passwordDescription')}</CardDescription>
        </CardHeader>
        <CardContent>
          <ChangePasswordForm />
        </CardContent>
      </Card>
    </div>
  );
}

import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';

import { PageHeader } from '@/components/page-header';
import { appointmentService } from '@/features/appointments/service';
import { authService } from '@/features/auth/service';
import { redirect } from '@/i18n/navigation';

import { AccountForm } from './components/account-form';
import { AccountSection } from './components/account-section';
import { ChangeEmailSection } from './components/change-email-section';
import { ChangePasswordForm } from './components/change-password-form';
import { CustomerAppointments } from './components/customer-appointments';
import { DeleteAccount } from './components/delete-account';
import { Passkeys } from './components/passkeys';
import { TwoStepSignIn } from './components/two-step-sign-in';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('AccountPage');

  return { title: t('title'), description: t('description') };
}

export default async function AccountPage() {
  const session = await authService.getSession();

  if (!session?.user) {
    const locale = await getLocale();
    return redirect({ href: '/login', locale });
  }

  const t = await getTranslations('AccountPage');
  const isCustomer =
    session.user.role === 'USER' && !session.isTwoStepSetupPending;
  const appointments = isCustomer
    ? await appointmentService.getUpcomingForCustomer(session.user.id)
    : [];
  const canUsePasskeys = !isCustomer && !session.isTwoStepSetupPending;
  const passkeys = canUsePasskeys ? await authService.getPasskeys() : [];

  return (
    <div>
      <PageHeader
        title={t('title')}
        description={t('welcome', { name: session.user.name })}
      />
      <div className="divide-y">
        {isCustomer ? (
          <CustomerAppointments appointments={appointments} />
        ) : (
          <AccountSection
            title={t('twoStepTitle')}
            description={t('twoStepDescription')}
          >
            <TwoStepSignIn
              isEnabled={session.user.twoFactorEnabled ?? false}
              isRequired={session.isTwoStepSetupPending}
            />
          </AccountSection>
        )}
        {canUsePasskeys && (
          <AccountSection
            title={t('passkeysTitle')}
            description={t('passkeysDescription')}
          >
            <Passkeys passkeys={passkeys} />
          </AccountSection>
        )}
        <AccountSection
          title={t('profileTitle')}
          description={t('profileDescription')}
        >
          <AccountForm name={session.user.name} />
        </AccountSection>
        <AccountSection
          title={t('emailTitle')}
          description={t('emailDescription')}
        >
          <ChangeEmailSection email={session.user.email} />
        </AccountSection>
        <AccountSection
          title={t('passwordTitle')}
          description={t('passwordDescription')}
        >
          <ChangePasswordForm />
        </AccountSection>
        {isCustomer && (
          <AccountSection
            title={t('deleteTitle')}
            description={t('deleteDescription')}
          >
            <DeleteAccount />
          </AccountSection>
        )}
      </div>
    </div>
  );
}

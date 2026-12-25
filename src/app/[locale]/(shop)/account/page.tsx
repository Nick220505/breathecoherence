import type { Metadata } from 'next';
import {
  CalendarDays,
  ChevronRight,
  KeyRound,
  Mail,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import { getLocale, getTranslations } from 'next-intl/server';

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { appointmentService } from '@/features/appointments/service';
import { authService } from '@/features/auth/service';
import { redirect } from '@/i18n/navigation';

import { AccountForm } from './components/account-form';
import { ChangeEmailSection } from './components/change-email-section';
import { ChangePasswordForm } from './components/change-password-form';
import { CustomerAppointments } from './components/customer-appointments';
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

  return (
    <div className="mx-auto max-w-5xl space-y-8 py-8">
      <header className="from-primary/10 via-background relative overflow-hidden rounded-2xl border bg-linear-to-br to-violet-500/10 p-6 shadow-sm sm:p-8">
        <div className="relative flex items-start gap-4">
          <div className="bg-primary/10 text-brand flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl">
            <UserRound className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <p className="text-muted-foreground text-sm font-medium">
              {t('welcome', { name: session.user.name })}
            </p>
            <h1 className="text-3xl font-bold tracking-tight">{t('title')}</h1>
            <p className="text-muted-foreground max-w-2xl">
              {t('description')}
            </p>
          </div>
        </div>

        <nav
          aria-label={t('quickLinks')}
          className="relative mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
        >
          {isCustomer && (
            <a
              href="#appointments"
              className="bg-background/80 hover:bg-background group flex items-center gap-3 rounded-xl border p-3 transition-colors"
            >
              <span className="bg-warning text-warning-foreground flex h-10 w-10 shrink-0 items-center justify-center rounded-lg">
                <CalendarDays className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">
                  {t('appointmentsLink')}
                </span>
                <span className="text-muted-foreground block text-xs">
                  {t('appointmentsHint')}
                </span>
              </span>
              <ChevronRight className="text-muted-foreground h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </a>
          )}
          <a
            href="#profile"
            className="bg-background/80 hover:bg-background group flex items-center gap-3 rounded-xl border p-3 transition-colors"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-sky-500/10 text-sky-600">
              <UserRound className="h-5 w-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-medium">{t('profileLink')}</span>
              <span className="text-muted-foreground block text-xs">
                {t('profileHint')}
              </span>
            </span>
            <ChevronRight className="text-muted-foreground h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </a>
          <a
            href="#email"
            className="bg-background/80 hover:bg-background group flex items-center gap-3 rounded-xl border p-3 transition-colors"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600">
              <Mail className="h-5 w-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-medium">{t('emailLink')}</span>
              <span className="text-muted-foreground block text-xs">
                {t('emailHint')}
              </span>
            </span>
            <ChevronRight className="text-muted-foreground h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </a>
          <a
            href="#security"
            className="bg-background/80 hover:bg-background group flex items-center gap-3 rounded-xl border p-3 transition-colors"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-violet-500/10 text-violet-600">
              <KeyRound className="h-5 w-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-medium">{t('securityLink')}</span>
              <span className="text-muted-foreground block text-xs">
                {t('securityHint')}
              </span>
            </span>
            <ChevronRight className="text-muted-foreground h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </a>
        </nav>
      </header>

      {!isCustomer && (
        <section id="two-step" className="scroll-mt-24">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-500/10 text-violet-600">
                  <ShieldCheck className="h-5 w-5" />
                </span>
                <div>
                  <CardTitle>{t('twoStepTitle')}</CardTitle>
                  <CardDescription>{t('twoStepDescription')}</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <TwoStepSignIn
                isEnabled={session.user.twoFactorEnabled ?? false}
                isRequired={session.isTwoStepSetupPending}
              />
            </CardContent>
          </Card>
        </section>
      )}

      {isCustomer && (
        <section id="appointments" className="scroll-mt-24">
          <CustomerAppointments appointments={appointments} />
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <section id="profile" className="scroll-mt-24">
          <Card className="h-full">
            <CardHeader>
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600">
                  <UserRound className="h-5 w-5" />
                </span>
                <div>
                  <CardTitle>{t('profileTitle')}</CardTitle>
                  <CardDescription>{t('profileDescription')}</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <AccountForm name={session.user.name} />
            </CardContent>
          </Card>
        </section>

        <section id="email" className="scroll-mt-24">
          <Card className="h-full">
            <CardHeader>
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600">
                  <Mail className="h-5 w-5" />
                </span>
                <div>
                  <CardTitle>{t('emailTitle')}</CardTitle>
                  <CardDescription>{t('emailDescription')}</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <ChangeEmailSection email={session.user.email} />
            </CardContent>
          </Card>
        </section>
      </div>

      <section id="security" className="scroll-mt-24">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-500/10 text-violet-600">
                <KeyRound className="h-5 w-5" />
              </span>
              <div>
                <CardTitle>{t('passwordTitle')}</CardTitle>
                <CardDescription>{t('passwordDescription')}</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <ChangePasswordForm />
          </CardContent>
        </Card>
      </section>
    </div>
  );
}

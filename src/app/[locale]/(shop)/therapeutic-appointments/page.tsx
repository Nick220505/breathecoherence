import { getLocale, getTranslations } from 'next-intl/server';

import { appointmentService } from '@/features/appointments/service';
import type { ScheduleSlot } from '@/features/appointments/types';
import { authService } from '@/features/auth/service';
import { redirect } from '@/i18n/routing';

import { TherapistSchedule } from './components/therapist-schedule';

export default async function TherapeuticAppointmentsPage() {
  const session = await authService.getSession();

  if (!session?.user) {
    const locale = await getLocale();
    return redirect({ href: '/login', locale });
  }

  const t = await getTranslations('TherapeuticAppointmentsPage');

  if (session.user.role !== 'THERAPIST') {
    return (
      <main className="container mx-auto px-4 py-12">
        <h1 className="text-3xl font-bold">{t('title')}</h1>
      </main>
    );
  }

  const schedule: ScheduleSlot[] = await appointmentService.getSchedule(
    session.user.id,
  );

  return (
    <main className="container mx-auto space-y-8 px-4 py-12">
      <div>
        <h1 className="text-3xl font-bold">{t('title')}</h1>
        <p className="text-muted-foreground mt-2">{t('description')}</p>
      </div>
      <TherapistSchedule initialSchedule={schedule} />
    </main>
  );
}

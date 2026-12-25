import type { Metadata } from 'next';
import { CalendarX } from 'lucide-react';
import { getLocale, getTranslations } from 'next-intl/server';

import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
} from '@/components/ui/empty';
import {
  getCurrentDateInFlorida,
  getInitialWeekStart,
  getLastBookableDate,
  getWeekStart,
} from '@/features/appointments/dates';
import { appointmentService } from '@/features/appointments/service';
import { hasPermission } from '@/features/auth/permissions';
import { authService } from '@/features/auth/service';
import { Link } from '@/i18n/navigation';
import { getPageAlternates } from '@/lib/site-metadata';

import { TherapistAgenda } from './components/therapist-agenda';
import { TherapistSchedule } from './components/therapist-schedule';
import { WeeklyScheduleForm } from './components/weekly-schedule-form';

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const t = await getTranslations('TherapeuticAppointmentsPage');

  return {
    title: t('title'),
    description: t('description'),
    alternates: getPageAlternates(locale, () => '/therapeutic-appointments'),
  };
}

export default async function TherapeuticAppointmentsPage() {
  const session = await authService.getSession();
  const t = await getTranslations('TherapeuticAppointmentsPage');
  const today = getCurrentDateInFlorida();
  const weekStart = getInitialWeekStart();
  const user = session?.user;
  const therapistId =
    user && hasPermission(user.role, { schedule: ['manage'] }) ? user.id : null;
  const customer =
    user && hasPermission(user.role, { appointment: ['book'] }) ? user : null;
  const [schedules, slots, therapistAppointments] = await Promise.all([
    appointmentService.getPublicSchedules(),
    appointmentService.getSlotsForWeek(weekStart),
    therapistId
      ? appointmentService.getTherapistAppointmentsForWeek(
          therapistId,
          weekStart,
        )
      : [],
  ]);
  const ownSchedule =
    schedules.find((schedule) => schedule.therapistId === therapistId)?.slots ??
    [];
  const bookableSchedules = schedules.filter(
    (schedule) => schedule.therapistId !== therapistId,
  );

  return (
    <main className="container mx-auto space-y-8 px-4 py-12">
      <div>
        <h1 className="text-3xl font-bold">{t('title')}</h1>
        <p className="text-muted-foreground mt-2">
          {therapistId ? t('therapistDescription') : t('description')}
        </p>
      </div>
      {!session && bookableSchedules.length > 0 && (
        <p className="border-primary/30 bg-primary/5 rounded-lg border px-4 py-3 text-sm">
          {t.rich('signInToBook', {
            link: (chunks) => (
              <Link
                href="/login"
                className="text-brand font-medium underline underline-offset-4"
              >
                {chunks}
              </Link>
            ),
          })}
        </p>
      )}
      {therapistId && (
        <>
          <TherapistAgenda
            therapistId={therapistId}
            initialDate={getWeekStart(today) === weekStart ? today : weekStart}
            initialSlots={slots}
            initialAppointments={therapistAppointments}
          />
          <WeeklyScheduleForm schedule={ownSchedule} />
        </>
      )}
      {!therapistId && bookableSchedules.length === 0 && (
        <Empty>
          <EmptyHeader>
            <EmptyMedia>
              <CalendarX />
            </EmptyMedia>
            <EmptyDescription>{t('empty')}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}
      {bookableSchedules.map((schedule) => (
        <section key={schedule.therapistId} className="space-y-4">
          <h2 className="text-xl font-semibold">{schedule.therapistName}</h2>
          <TherapistSchedule
            therapistId={schedule.therapistId}
            therapistName={schedule.therapistName}
            isBookable={customer !== null}
            customerName={customer?.name ?? null}
            customerEmail={customer?.email ?? null}
            initialWeekStart={weekStart}
            lastBookableDate={getLastBookableDate()}
            initialSlots={slots}
          />
        </section>
      ))}
    </main>
  );
}

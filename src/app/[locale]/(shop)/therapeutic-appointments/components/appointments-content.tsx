import { CalendarX } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
} from '@/components/ui/empty';
import {
  getInitialWeekStart,
  getLastBookableDate,
} from '@/features/appointments/dates';
import { appointmentService } from '@/features/appointments/service';
import { hasPermission } from '@/features/auth/permissions';
import { authService } from '@/features/auth/service';
import { Link } from '@/i18n/navigation';
import { getCurrentDateInFlorida, getWeekStart } from '@/lib/calendar';

import { AppointmentFacts } from './appointment-facts';
import { TherapistAgenda } from './therapist-agenda';
import { TherapistSchedule } from './therapist-schedule';
import { WeeklyScheduleForm } from './weekly-schedule-form';

export async function AppointmentsContent() {
  const session = await authService.getSession();
  const t = await getTranslations('AppointmentsContent');
  const today = getCurrentDateInFlorida();
  const weekStart = getInitialWeekStart();
  const user = session?.user;
  const therapistId =
    user && hasPermission(user.role, { schedule: ['manage'] }) ? user.id : null;
  const isSetupPending = session?.isTwoStepSetupPending ?? false;
  const customer =
    user &&
    !isSetupPending &&
    hasPermission(user.role, { appointment: ['book'] })
      ? user
      : null;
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
    <div className="space-y-10">
      <div className="space-y-5">
        <p className="text-muted-foreground max-w-2xl text-pretty">
          {therapistId ? t('therapistDescription') : t('description')}
        </p>
        {!therapistId && <AppointmentFacts />}
      </div>
      {!session && bookableSchedules.length > 0 && (
        <p className="bg-primary/5 rounded-2xl px-5 py-4">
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
      {isSetupPending && (
        <p className="bg-primary/5 rounded-2xl px-5 py-4">
          {t.rich('setUpTwoSteps', {
            link: (chunks) => (
              <Link
                href="/account"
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
        <TherapistSchedule
          key={schedule.therapistId}
          therapistId={schedule.therapistId}
          therapistName={schedule.therapistName}
          isBookable={customer !== null}
          customerName={customer?.name ?? null}
          customerEmail={customer?.email ?? null}
          initialWeekStart={weekStart}
          lastBookableDate={getLastBookableDate()}
          initialSlots={slots}
        />
      ))}
    </div>
  );
}

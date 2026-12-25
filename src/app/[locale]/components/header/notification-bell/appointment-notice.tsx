import { useLocale, useTranslations } from 'next-intl';

import { buttonVariants } from '@/components/ui/button';
import { formatHour } from '@/features/appointments/dates';
import type { AppointmentNotification } from '@/features/appointments/types';
import { Link } from '@/i18n/navigation';
import { formatCalendarDate, formatDate } from '@/lib/format-date';
import { formatMoney } from '@/lib/money';
import { cn } from '@/lib/utils';

import { AppointmentNoticeText } from './appointment-notice-text';

interface AppointmentNoticeProps {
  notification: AppointmentNotification;
  isCustomer: boolean;
  isNew: boolean;
  onNavigate: () => void;
}

export function AppointmentNotice({
  notification,
  isCustomer,
  isNew,
  onNavigate,
}: Readonly<AppointmentNoticeProps>) {
  const t = useTranslations('AppointmentNotice');
  const locale = useLocale();

  return (
    <>
      <div>
        <p className="text-sm font-medium">
          <AppointmentNoticeText notification={notification} />
          {isNew && (
            <span className="bg-primary text-primary-foreground ml-2 rounded-full px-2 py-0.5 text-xs">
              {t('new')}
            </span>
          )}
        </p>
        {isCustomer && notification.priceCents !== null && (
          <p className="border-primary bg-primary/10 text-brand mt-2 rounded-md border-2 px-3 py-2 text-sm font-bold">
            {t('appointmentCashPayment', {
              price: formatMoney(notification.priceCents, locale),
            })}
          </p>
        )}
        <p className="text-muted-foreground mt-1 text-xs">
          {formatCalendarDate(notification.appointmentDate, locale)}
          {' · '}
          {formatHour(notification.hour)}
        </p>
        <p className="text-muted-foreground mt-1 text-xs">
          {t('appointmentNoticeDate', {
            date: formatDate(notification.createdAt, locale),
          })}
        </p>
        {notification.event === 'RESCHEDULED' &&
          notification.previousAppointmentDate &&
          notification.previousHour !== null && (
            <p className="text-muted-foreground mt-1 text-xs">
              {t('appointmentRescheduledFrom', {
                date: formatCalendarDate(
                  notification.previousAppointmentDate,
                  locale,
                ),
                time: formatHour(notification.previousHour),
              })}
            </p>
          )}
      </div>
      <Link
        href={
          isCustomer
            ? { pathname: '/account', hash: 'appointments' }
            : '/therapeutic-appointments'
        }
        onClick={onNavigate}
        className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
      >
        {t('viewAppointments')}
      </Link>
    </>
  );
}

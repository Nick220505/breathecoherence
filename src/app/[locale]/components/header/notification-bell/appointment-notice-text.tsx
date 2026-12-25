import { useTranslations } from 'next-intl';

import {
  addCalendarDays,
  formatHour,
  getCurrentDateInFlorida,
} from '@/features/appointments/dates';
import type { AppointmentNotification } from '@/features/appointments/types';

interface AppointmentNoticeTextProps {
  notification: AppointmentNotification;
}

export function AppointmentNoticeText({
  notification,
}: Readonly<AppointmentNoticeTextProps>) {
  const t = useTranslations('AppointmentNoticeText');
  const person = notification.counterpartyName;

  if (notification.event !== 'REMINDER') {
    return t(`appointmentEvent.${notification.event.toLowerCase()}`, {
      person,
    });
  }

  const time = formatHour(notification.hour);
  const today = getCurrentDateInFlorida();
  if (notification.appointmentDate === today) {
    return t('appointmentEvent.reminderToday', { person, time });
  }
  if (notification.appointmentDate === addCalendarDays(today, 1)) {
    return t('appointmentEvent.reminderTomorrow', { person, time });
  }
  return t('appointmentEvent.reminder', { person, time });
}

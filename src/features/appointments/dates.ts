import {
  addCalendarDays,
  getCurrentDateInFlorida,
  getCurrentHourInFlorida,
  getCurrentWeekStart,
  getDayOfWeek,
} from '@/lib/calendar';

import {
  MAX_BOOKING_DAYS_AHEAD,
  WORKING_DAYS,
  WORKING_HOURS,
} from './constants';

export function isFutureAppointment(
  appointmentDate: string,
  hour: number,
  now = new Date(),
): boolean {
  const currentDate = getCurrentDateInFlorida(now);
  if (appointmentDate !== currentDate) {
    return appointmentDate > currentDate;
  }

  return hour > getCurrentHourInFlorida(now);
}

export function getLastBookableDate(now = new Date()): string {
  return addCalendarDays(getCurrentDateInFlorida(now), MAX_BOOKING_DAYS_AHEAD);
}

export function isBookableHour(
  appointmentDate: string,
  hour: number,
  now = new Date(),
): boolean {
  return (
    WORKING_DAYS.includes(getDayOfWeek(appointmentDate)) &&
    isFutureAppointment(appointmentDate, hour, now) &&
    appointmentDate <= getLastBookableDate(now)
  );
}

export function getInitialWeekStart(now = new Date()): string {
  const weekStart = getCurrentWeekStart(now);
  const lastWorkingDate = addCalendarDays(weekStart, WORKING_DAYS.length - 1);
  const lastWorkingHour = WORKING_HOURS[WORKING_HOURS.length - 1];

  return isFutureAppointment(lastWorkingDate, lastWorkingHour, now)
    ? weekStart
    : addCalendarDays(weekStart, 7);
}

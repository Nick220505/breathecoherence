import {
  MAX_BOOKING_DAYS_AHEAD,
  WORKING_DAYS,
  WORKING_HOURS,
} from './constants';

export const APPOINTMENT_TIME_ZONE = 'America/New_York';

export function getCurrentDateInFlorida(now = new Date()): string {
  const dateParts = new Intl.DateTimeFormat('en-US', {
    timeZone: APPOINTMENT_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const year = dateParts.find((part) => part.type === 'year')?.value;
  const month = dateParts.find((part) => part.type === 'month')?.value;
  const day = dateParts.find((part) => part.type === 'day')?.value;

  if (!year || !month || !day) {
    throw new Error('Could not determine the current date in Florida');
  }

  return `${year}-${month}-${day}`;
}

export function addCalendarDays(date: string, days: number): string {
  const calendarDate = new Date(`${date}T00:00:00.000Z`);
  calendarDate.setUTCDate(calendarDate.getUTCDate() + days);

  return calendarDate.toISOString().slice(0, 10);
}

export function formatHour(hour: number): string {
  return `${hour.toString().padStart(2, '0')}:00`;
}

export function getMonthStart(date: string, monthOffset = 0): string {
  const [year, month] = date.split('-').map(Number);
  const monthStart = new Date(Date.UTC(year, month - 1 + monthOffset, 1));

  return monthStart.toISOString().slice(0, 10);
}

export function getMonthEnd(date: string, monthOffset = 0): string {
  return addCalendarDays(getMonthStart(date, monthOffset + 1), -1);
}

export function getDayOfWeek(date: string): number {
  return new Date(`${date}T00:00:00.000Z`).getUTCDay();
}

export function getWeekStart(date: string): string {
  const dayOfWeek = getDayOfWeek(date);
  const daysSinceMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;

  return addCalendarDays(date, -daysSinceMonday);
}

export function getCurrentWeekStart(now = new Date()): string {
  return getWeekStart(getCurrentDateInFlorida(now));
}

export function getCurrentHourInFlorida(now = new Date()): number {
  const hourPart = new Intl.DateTimeFormat('en-US', {
    timeZone: APPOINTMENT_TIME_ZONE,
    hour: '2-digit',
    hourCycle: 'h23',
  })
    .formatToParts(now)
    .find((part) => part.type === 'hour');

  if (!hourPart) {
    throw new Error('Could not determine the current time in Florida');
  }

  return Number(hourPart.value);
}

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

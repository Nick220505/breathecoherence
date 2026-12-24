import { WORKING_DAYS, WORKING_HOURS } from './constants';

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

export function isFutureAppointment(
  appointmentDate: string,
  hour: number,
  now = new Date(),
): boolean {
  const timeParts = new Intl.DateTimeFormat('en-US', {
    timeZone: APPOINTMENT_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const year = timeParts.find((part) => part.type === 'year')?.value;
  const month = timeParts.find((part) => part.type === 'month')?.value;
  const day = timeParts.find((part) => part.type === 'day')?.value;
  const currentHour = timeParts.find((part) => part.type === 'hour')?.value;

  if (!year || !month || !day || !currentHour) {
    throw new Error('Could not determine the current time in Florida');
  }

  const currentDate = `${year}-${month}-${day}`;
  if (appointmentDate !== currentDate) {
    return appointmentDate > currentDate;
  }

  return hour > Number(currentHour);
}

export function getInitialWeekStart(now = new Date()): string {
  const weekStart = getCurrentWeekStart(now);
  const lastWorkingDate = addCalendarDays(weekStart, WORKING_DAYS.length - 1);
  const lastWorkingHour = WORKING_HOURS[WORKING_HOURS.length - 1];

  return isFutureAppointment(lastWorkingDate, lastWorkingHour, now)
    ? weekStart
    : addCalendarDays(weekStart, 7);
}

import type { Locator, Page } from '@playwright/test';

import { getInitialWeekStart } from '@/features/appointments/dates';
import type { User } from '@/features/auth/schema';
import { addCalendarDays } from '@/lib/calendar';

import { createUser, publishSchedule } from './database';

export const nextMonday = addCalendarDays(getInitialWeekStart(), 7);

export async function createTherapist(hours: number[]): Promise<User> {
  const therapist = await createUser({
    name: `Therapist ${crypto.randomUUID()}`,
    role: 'THERAPIST',
  });
  await publishSchedule(therapist.id, hours);
  return therapist;
}

export async function openNextWeek(
  page: Page,
  therapistName: string,
): Promise<Locator> {
  await page.goto('/en/therapeutic-appointments');
  return showNextWeek(page, therapistName);
}

export async function showNextWeek(
  page: Page,
  therapistName: string,
): Promise<Locator> {
  const calendar = page.locator('section').filter({
    has: page.getByRole('heading', { name: therapistName }),
  });
  await calendar.getByRole('button', { name: 'Next week' }).click();
  return calendar;
}

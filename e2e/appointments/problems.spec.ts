import type { Page } from '@playwright/test';

import { getInitialWeekStart } from '@/features/appointments/dates';
import {
  addCalendarDays,
  getCurrentDateInFlorida,
  getWeekStart,
} from '@/lib/calendar';

import { expect, test } from '../fixtures';
import {
  createTherapist,
  nextMonday,
  openNextWeek,
} from '../support/appointments';
import {
  createAppointment,
  createUser,
  useUpRequests,
} from '../support/database';
import { disconnect } from '../support/network';

const AVAILABILITY = '**/api/therapeutic-appointments/availability*';

test('booking explains that the server did not answer', async ({
  page,
  customer,
}) => {
  const therapist = await createTherapist([9]);
  await disconnect(page, '/api/therapeutic-appointments/**');
  const calendar = await openNextWeek(page, therapist.name);
  await calendar
    .getByRole('button', { name: 'Monday 09:00, Available' })
    .click();
  await page.getByRole('button', { name: 'Confirm appointment' }).click();
  await expect(
    page.getByText('Could not book this appointment. Please try again.'),
  ).toBeVisible();
  expect(customer.role).toBe('USER');
});

test('nobody books while the hours cannot be checked', async ({
  page,
  customer,
}) => {
  const therapist = await createTherapist([9]);
  await page.route(AVAILABILITY, (route) => route.abort());
  await page.goto('/en/therapeutic-appointments');
  const calendar = page.locator('section').filter({
    has: page.getByRole('heading', { name: therapist.name }),
  });
  await expect(
    calendar.getByText(/^Could not refresh availability/),
  ).toBeVisible();
  expect(customer.role).toBe('USER');
});

test('a customer has a limit of changes', async ({ page, customer }) => {
  const limitMessage = page.getByText(
    /^You changed your appointments too many times today/,
  );
  const therapist = await createTherapist([9, 10]);
  await createAppointment({
    therapistId: therapist.id,
    customerId: customer.id,
    appointmentDate: nextMonday,
    hour: 9,
  });
  await useUpRequests('appointment-change', customer.id);

  await page.goto('/en/account');
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.getByRole('button', { name: 'Confirm cancellation' }).click();
  await expect(limitMessage).toBeVisible();

  await page.goto('/en/account');
  await page.getByRole('button', { name: 'Reschedule' }).click();
  const change = page.getByRole('dialog');
  await change.getByLabel('Date').fill(addCalendarDays(nextMonday, 1));
  await change.getByLabel('Available time').selectOption('10:00');
  await change.getByRole('button', { name: 'Confirm new time' }).click();
  await expect(limitMessage).toBeVisible();
});

test('changing an appointment explains what went wrong', async ({
  page,
  customer,
}) => {
  const therapist = await createTherapist([9, 10, 11]);
  await createAppointment({
    therapistId: therapist.id,
    customerId: customer.id,
    appointmentDate: nextMonday,
    hour: 9,
  });
  await page.goto('/en/account');
  await page.getByRole('button', { name: 'Reschedule' }).click();
  const change = page.getByRole('dialog');
  await page.route(AVAILABILITY, (route) => route.abort());
  await change.getByLabel('Date').fill(addCalendarDays(nextMonday, 2));
  await expect(
    change.getByText('Could not check availability. Try again.'),
  ).toBeVisible();
  await page.unroute(AVAILABILITY);

  await change.getByLabel('Date').fill(addCalendarDays(nextMonday, 1));
  await change.getByLabel('Available time').selectOption('10:00');
  await createAppointment({
    therapistId: therapist.id,
    customerId: (await createUser({ name: 'Oscar Other' })).id,
    appointmentDate: addCalendarDays(nextMonday, 1),
    hour: 10,
  });
  await change.getByRole('button', { name: 'Confirm new time' }).click();
  await expect(
    page.getByText('That time is no longer available. Choose another time.'),
  ).toBeVisible();

  await disconnect(page, '/api/therapeutic-appointments/**');
  await change.getByLabel('Available time').selectOption('11:00');
  await change.getByRole('button', { name: 'Confirm new time' }).click();
  await expect(
    page.getByText('Could not update the appointment. Please try again.'),
  ).toBeVisible();
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.getByRole('button', { name: 'Confirm cancellation' }).click();
  await expect(
    page
      .getByText('Could not update the appointment. Please try again.')
      .first(),
  ).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByText(therapist.name)).toBeVisible();
});

test('an appointment that was already cancelled does not change', async ({
  page,
  customer,
}) => {
  const therapist = await createTherapist([9]);
  const id = await createAppointment({
    therapistId: therapist.id,
    customerId: customer.id,
    appointmentDate: nextMonday,
    hour: 9,
    status: 'CANCELLED',
  });
  for (const data of [
    { action: 'cancel' },
    { action: 'reschedule', appointmentDate: nextMonday, hour: 9 },
    {
      action: 'reschedule',
      appointmentDate: addCalendarDays(nextMonday, 1),
      hour: 9,
    },
  ]) {
    const response = await page.request.patch(
      `/api/therapeutic-appointments/bookings/${id}`,
      { data },
    );
    expect(response.ok()).toBe(false);
  }
});

const openAgendaDay = async (page: Page) => {
  await page.goto('/en/therapeutic-appointments');
  await page.getByRole('button', { name: 'Week', exact: true }).click();
  await page.getByRole('button', { name: 'Next week' }).first().click();
};

test('the agenda explains what went wrong', async ({ page, signInStaff }) => {
  const therapist = await createTherapist([9, 10]);
  await signInStaff(page, therapist);
  await openAgendaDay(page);
  await page.getByRole('button', { name: 'Monday 09:00, Available' }).click();
  await createAppointment({
    therapistId: therapist.id,
    customerId: (await createUser({ name: 'Carla Customer' })).id,
    appointmentDate: nextMonday,
    hour: 9,
  });
  await page.getByRole('button', { name: 'Block this hour' }).click();
  await expect(
    page.getByText(/^These hours can no longer be blocked/),
  ).toBeVisible();

  await disconnect(page, '/api/therapeutic-appointments/**');
  await page.getByRole('button', { name: 'Monday 10:00, Available' }).click();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.getByRole('button', { name: 'Monday 10:00, Available' }).click();
  await page.getByRole('button', { name: 'Block this hour' }).click();
  await expect(
    page.getByText('Could not update your agenda. Please try again.'),
  ).toBeVisible();

  await page.route(AVAILABILITY, (route) => route.abort());
  await page.getByRole('button', { name: 'Next week' }).first().click();
  await expect(page.getByText(/^Could not refresh your agenda/)).toBeVisible();

  const hour = page.getByRole('button', { name: 'Tuesday 9:00', exact: true });
  await hour.click();
  await page.getByRole('button', { name: 'Save weekly hours' }).click();
  await expect(
    page.getByText('Could not save your weekly hours. Please try again.'),
  ).toBeVisible();
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('a therapist reads the agenda day by day', async ({
    page,
    signInStaff,
  }) => {
    const therapist = await createTherapist([9]);
    const customer = await createUser({ name: 'Carla Customer' });
    const today = getCurrentDateInFlorida();
    const firstDay =
      getWeekStart(today) === getInitialWeekStart()
        ? today
        : getInitialWeekStart();
    await createAppointment({
      therapistId: therapist.id,
      customerId: customer.id,
      appointmentDate: addCalendarDays(firstDay, 7),
      hour: 9,
    });
    await signInStaff(page, therapist);
    await openAgendaDay(page);
    await page.getByRole('button', { name: 'Day', exact: true }).click();
    await expect(page.getByText(customer.email)).toBeVisible();
    await page.getByRole('button', { name: 'Next day' }).click();
    await expect(page.getByText('No appointments')).toBeVisible();
    await page.getByRole('button', { name: 'Previous day' }).click();
    await expect(
      page.getByText('1 appointment', { exact: true }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Today' }).click();
    await page.getByRole('button', { name: 'Week', exact: true }).click();
    await page.getByRole('button', { name: 'Day', exact: true }).click();
  });
});

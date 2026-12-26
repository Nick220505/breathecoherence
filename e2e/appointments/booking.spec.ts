import { addCalendarDays } from '@/features/appointments/dates';

import { expect, test } from '../fixtures';
import {
  createTherapist,
  nextMonday,
  openNextWeek,
  showNextWeek,
} from '../support/appointments';
import { createAppointment, createUser } from '../support/database';
import { waitForEmail } from '../support/services';

test('a customer books, moves and cancels an appointment', async ({
  page,
  customer,
}) => {
  const therapist = await createTherapist([9, 10]);
  const calendar = await openNextWeek(page, therapist.name);
  await calendar
    .getByRole('button', { name: 'Monday 9:00, Available' })
    .click();
  const confirmation = page.getByRole('dialog');
  await expect(confirmation.getByText('$50.00')).toBeVisible();
  await confirmation
    .getByRole('button', { name: 'Confirm appointment' })
    .click();
  await expect(
    page.getByText('Your appointment has been confirmed.'),
  ).toBeVisible();
  await expect(calendar.getByText('Occupied')).toBeVisible();
  await waitForEmail(customer.email, /is confirmed/);
  await waitForEmail(therapist.email, /Carla Customer/);

  await page.goto('/en/account');
  await expect(page.getByText('1 upcoming appointment')).toBeVisible();
  await page.getByRole('button', { name: 'Reschedule' }).click();
  const change = page.getByRole('dialog');
  await change.getByLabel('Date').fill('');
  await expect(
    change.getByRole('button', { name: 'Confirm new time' }),
  ).toBeDisabled();
  await change.getByLabel('Date').fill(addCalendarDays(nextMonday, 5));
  await expect(
    change.getByText('No available times for this date.').last(),
  ).toBeVisible();
  await change.getByLabel('Date').fill(addCalendarDays(nextMonday, 1));
  await change.getByLabel('Available time').selectOption('10:00');
  await change.getByRole('button', { name: 'Confirm new time' }).click();
  await expect(page.getByText('Appointment rescheduled.')).toBeVisible();

  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.getByRole('button', { name: 'Keep appointment' }).click();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.getByRole('button', { name: 'Confirm cancellation' }).click();
  await expect(page.getByText('Appointment cancelled.')).toBeVisible();
  await expect(
    page.getByText('You do not have any upcoming appointments.'),
  ).toBeVisible();
});

test('a customer returns to the account and sees the new appointment', async ({
  page,
  customer,
}) => {
  const therapist = await createTherapist([9]);
  await page.goto('/en/account');
  await expect(page.getByText(`Welcome back, ${customer.name}`)).toBeVisible();
  await expect(
    page.getByText('You do not have any upcoming appointments.'),
  ).toBeVisible();

  await page
    .getByRole('banner')
    .getByRole('link', { name: 'Therapeutic Appointments' })
    .click();
  await expect(page).toHaveURL('/en/therapeutic-appointments');
  const calendar = await showNextWeek(page, therapist.name);
  await calendar
    .getByRole('button', { name: 'Monday 9:00, Available' })
    .click();
  await page.getByRole('button', { name: 'Confirm appointment' }).click();
  await expect(
    page.getByText('Your appointment has been confirmed.'),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Open user menu' }).click();
  await page.getByRole('menuitem', { name: 'My account' }).click();
  await expect(page).toHaveURL('/en/account');
  await expect(page.getByText('1 upcoming appointment')).toBeVisible();
  await expect(
    page.getByRole('heading', { name: therapist.name }),
  ).toBeVisible();
});

test('two customers cannot book the same hour', async ({
  page,
  customer,
  openWindow,
  signIn,
}) => {
  const therapist = await createTherapist([9]);
  const otherPage = await openWindow();
  await signIn(otherPage, await createUser({ name: 'Oscar Other' }));
  for (const window of [page, otherPage]) {
    const calendar = await openNextWeek(window, therapist.name);
    await calendar
      .getByRole('button', { name: 'Monday 9:00, Available' })
      .click();
  }
  await page.getByRole('button', { name: 'Confirm appointment' }).click();
  await expect(
    page.getByText('Your appointment has been confirmed.'),
  ).toBeVisible();
  await otherPage.getByRole('button', { name: 'Confirm appointment' }).click();
  await expect(
    otherPage.getByText('This time was just booked or is no longer available.'),
  ).toBeVisible();
  expect(customer.role).toBe('USER');
});

test('a customer has a limit of upcoming appointments', async ({
  page,
  customer,
}) => {
  const therapist = await createTherapist([9, 10, 11, 12]);
  for (const hour of [9, 10, 11])
    await createAppointment({
      therapistId: therapist.id,
      customerId: customer.id,
      appointmentDate: nextMonday,
      hour,
    });
  const calendar = await openNextWeek(page, therapist.name);
  await calendar
    .getByRole('button', { name: 'Monday 12:00, Available' })
    .click();
  await page.getByRole('button', { name: 'Confirm appointment' }).click();
  await expect(
    page.getByText(/You already have 3 upcoming appointments/),
  ).toBeVisible();
});

test('a visitor sees the hours but signs in to book', async ({ page }) => {
  const therapist = await createTherapist([9]);
  const calendar = await openNextWeek(page, therapist.name);
  await expect(calendar.getByText('Available').first()).toBeVisible();
  await expect(calendar.getByRole('button', { name: /Available/ })).toHaveCount(
    0,
  );
  await calendar.getByRole('button', { name: 'Previous week' }).click();
  await page.getByRole('main').getByRole('link', { name: 'Sign in' }).click();
  await expect(page).toHaveURL('/en/login');
});

test('a therapist publishes hours and blocks some of them', async ({
  page,
  signIn,
}) => {
  const therapist = await createUser({
    name: `Therapist ${crypto.randomUUID()}`,
    role: 'THERAPIST',
  });
  await signIn(page, therapist);
  await page.goto('/en/therapeutic-appointments');
  await expect(
    page.getByText(/^You have not published your hours yet/),
  ).toBeVisible();
  for (const name of ['Tuesday 9:00', 'Tuesday 10:00']) {
    const hour = page.getByRole('button', { name, exact: true });
    if ((await hour.getAttribute('aria-pressed')) === 'false')
      await hour.click();
  }
  await page.getByRole('button', { name: 'Save weekly hours' }).click();
  await expect(page.getByText('Weekly hours saved.')).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Save weekly hours' }),
  ).toBeDisabled();

  await page.getByRole('button', { name: 'Week', exact: true }).click();
  await page.getByRole('button', { name: 'Next week' }).first().click();
  await page.getByRole('button', { name: 'Tuesday 09:00, Available' }).click();
  await page.getByRole('button', { name: 'Block this hour' }).click();
  await expect(
    page.getByText('Hours blocked. Customers can no longer book them.'),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Tuesday 09:00, Blocked' }).click();
  await page.getByRole('button', { name: 'Unblock this hour' }).click();
  await expect(page.getByText('Hours available again.')).toBeVisible();

  await page.getByRole('button', { name: 'Tuesday 09:00, Available' }).click();
  await page.getByRole('button', { name: 'Block all free hours' }).click();
  await expect(
    page.getByRole('button', { name: 'Tuesday 10:00, Blocked' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Tuesday 10:00, Blocked' }).click();
  await page.getByRole('button', { name: 'Unblock the whole day' }).click();
  await expect(
    page.getByRole('button', { name: 'Tuesday 09:00, Available' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Today' }).click();
});

test('a therapist sees who booked and receives the notice', async ({
  page,
  signIn,
  openWindow,
}) => {
  const therapist = await createTherapist([9]);
  const customer = await createUser({ name: 'Carla Customer' });
  const customerPage = await openWindow();
  await signIn(customerPage, customer);
  const calendar = await openNextWeek(customerPage, therapist.name);
  await calendar
    .getByRole('button', { name: 'Monday 9:00, Available' })
    .click();
  await customerPage
    .getByRole('button', { name: 'Confirm appointment' })
    .click();
  await expect(
    customerPage.getByText('Your appointment has been confirmed.'),
  ).toBeVisible();

  await signIn(page, therapist);
  await page.goto('/en/therapeutic-appointments');
  await page.getByRole('button', { name: 'Open notifications' }).click();
  await expect(
    page.getByText('Appointment with Carla Customer was booked.'),
  ).toBeVisible();
  await expect(page.getByText('New', { exact: true })).toBeVisible();
  await page
    .getByRole('dialog')
    .getByRole('link', { name: 'View appointments' })
    .click();

  await page.getByRole('button', { name: 'Week', exact: true }).click();
  await page.getByRole('button', { name: 'Next week' }).first().click();
  await page
    .getByRole('button', { name: 'Monday 09:00, Carla Customer' })
    .click();
  await expect(
    page.getByRole('dialog').getByText(customer.email),
  ).toBeVisible();
});

import type { Page } from '@playwright/test';

import {
  addCalendarDays,
  getCurrentDateInFlorida,
} from '@/features/appointments/dates';
import { returnRequests } from '@/features/returns/schema';

import { expect, test } from '../fixtures';
import { SITE_URL } from '../services/settings';
import {
  createAppointment,
  createOrder,
  createUser,
  db,
} from '../support/database';
import { disconnect } from '../support/network';
import { getSessionFile, PASSWORD, staff } from '../support/users';

test.use({ storageState: getSessionFile('admin') });

const getRow = (page: Page, email: string) =>
  page.getByRole('row').filter({ hasText: email });

const openAction = async (page: Page, email: string, name: string) => {
  await page.goto('/en/dashboard/users');
  await expect(async () => {
    if ((await getRow(page, email).count()) > 0) return;
    const nextPage = page.getByRole('link', { name: 'Next' });
    // The people that other tests add can move this one to another page.
    if ((await nextPage.count()) === 0) await page.goto('/en/dashboard/users');
    else await nextPage.click({ timeout: 1_000 });
    await expect(getRow(page, email)).toBeVisible({ timeout: 2_000 });
  }).toPass();
  await getRow(page, email).getByRole('button', { name }).click();
  return page.getByRole('dialog').or(page.getByRole('alertdialog'));
};

const signInAs = (page: Page, email: string) =>
  page.request.post('/api/auth/sign-in/email', {
    headers: { Origin: SITE_URL },
    data: { email, password: PASSWORD },
  });

test('a suspended account cannot enter until it is reactivated', async ({
  page,
  openWindow,
}) => {
  const { email, name } = await createUser({ name: 'Samuel Stopped' });
  const personPage = await openWindow();
  await expect(await signInAs(personPage, email)).toBeOK();

  const dialog = await openAction(page, email, 'Suspend account');
  await dialog.getByLabel('Reason (optional)').fill('a'.repeat(201));
  await dialog.getByRole('button', { name: 'Suspend', exact: true }).click();
  await expect(
    dialog.getByText('The reason can have up to 200 characters.'),
  ).toBeVisible();
  await dialog.getByLabel('Reason (optional)').fill('Payments with no owner');
  await dialog.getByRole('button', { name: 'Suspend', exact: true }).click();
  await expect(page.getByText(`${name} can no longer sign in.`)).toBeVisible();
  await expect(getRow(page, email).getByText('Suspended')).toBeVisible();
  await expect(
    getRow(page, email).getByText('Payments with no owner'),
  ).toBeVisible();

  await personPage.goto('/en/account');
  await expect(personPage).toHaveURL('/en/login');
  expect((await signInAs(personPage, email)).status()).toBe(403);

  await getRow(page, email)
    .getByRole('button', { name: 'Reactivate account' })
    .click();
  await dialog.getByRole('button', { name: 'Reactivate' }).click();
  await expect(page.getByText(`${name} can sign in again.`)).toBeVisible();
  await expect(getRow(page, email).getByText('Suspended')).toHaveCount(0);
  await expect(await signInAs(personPage, email)).toBeOK();

  await page.goto('/en/dashboard/activity');
  await expect(page.getByText('Account suspended').first()).toBeVisible();
  await expect(page.getByText('Account reactivated').first()).toBeVisible();
});

test('a suspension without a reason names the member of the staff', async ({
  page,
}) => {
  const name = `Elisa ${crypto.randomUUID().slice(0, 8)}`;
  const { email } = await createUser({ name, role: 'EMPLOYEE' });
  const dialog = await openAction(page, email, 'Suspend account');
  await dialog.getByRole('button', { name: 'Suspend', exact: true }).click();
  await expect(page.getByText(`${name} can no longer sign in.`)).toBeVisible();
  await page.goto('/en/dashboard/activity');
  await expect(page.getByRole('row').filter({ hasText: name })).toContainText(
    'Account suspended',
  );
});

test('the suspension explains that the server did not answer', async ({
  page,
}) => {
  const active = await createUser({ name: 'Ana Active' });
  const banned = await createUser({ name: 'Blas Banned', banned: true });
  await disconnect(page, '/api/auth/admin/*');
  const dialog = await openAction(page, active.email, 'Suspend account');
  await dialog.getByRole('button', { name: 'Suspend', exact: true }).click();
  await expect(
    dialog.getByText('Failed to suspend the account. Please try again.'),
  ).toBeVisible();

  await openAction(page, banned.email, 'Reactivate account');
  await dialog.getByRole('button', { name: 'Reactivate' }).click();
  await expect(
    page.getByText('Failed to reactivate the account. Please try again.'),
  ).toBeVisible();
});

test('an administrator cannot remove their own access', async ({ page }) => {
  const { email } = staff.admin;
  const dialog = await openAction(page, email, 'Suspend account');
  await dialog.getByRole('button', { name: 'Suspend', exact: true }).click();
  await expect(
    dialog.getByText('You cannot suspend your own account.'),
  ).toBeVisible();

  await openAction(page, email, 'Delete user');
  await dialog.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(
    page.getByText(/You cannot delete your own account|cannot be deleted/),
  ).toBeVisible();

  await openAction(page, email, 'Edit user');
  await dialog.getByLabel('Role').click();
  await page.getByRole('option', { name: 'Employee' }).click();
  await dialog.getByRole('button', { name: 'Save Changes' }).click();
  await expect(
    dialog.getByText(/^You cannot remove your own Administrator role/),
  ).toBeVisible();
});

test('a therapist with appointments is protected', async ({ page }) => {
  const customer = await createUser({ name: 'Carla Customer' });
  const busy = await createUser({ name: 'Berta Busy', role: 'THERAPIST' });
  await createAppointment({
    therapistId: busy.id,
    customerId: customer.id,
    appointmentDate: addCalendarDays(getCurrentDateInFlorida(), 7),
    hour: 9,
  });
  const dialog = await openAction(page, busy.email, 'Suspend account');
  await dialog.getByRole('button', { name: 'Suspend', exact: true }).click();
  await expect(
    dialog.getByText(/^This person has upcoming appointments/),
  ).toBeVisible();

  await openAction(page, busy.email, 'Edit user');
  await dialog.getByLabel('Role').click();
  await page.getByRole('option', { name: 'Customer' }).click();
  await dialog.getByRole('button', { name: 'Save Changes' }).click();
  await expect(
    dialog.getByText(/^This person has upcoming appointments/),
  ).toBeVisible();

  await openAction(page, busy.email, 'Delete user');
  await dialog.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(
    page.getByText(
      'This person has upcoming appointments and cannot be deleted.',
    ),
  ).toBeVisible();

  const former = await createUser({ name: 'Fabio Former', role: 'THERAPIST' });
  await createAppointment({
    therapistId: former.id,
    customerId: customer.id,
    appointmentDate: '2026-01-05',
    hour: 9,
  });
  await openAction(page, former.email, 'Delete user');
  await dialog.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(
    page.getByText(/^This person has past appointments and cannot be deleted/),
  ).toBeVisible();
});

test('an employee who reviewed a return is protected', async ({ page }) => {
  const customer = await createUser({ name: 'Rosa Return' });
  const employee = await createUser({ name: 'Raul', role: 'EMPLOYEE' });
  const order = await createOrder({ userId: customer.id });
  await db.insert(returnRequests).values({
    latestForOrderId: order.id,
    requesterId: customer.id,
    reason: 'It arrived broken',
    status: 'REJECTED',
    reviewedById: employee.id,
    reviewedAt: new Date(),
  });
  const dialog = await openAction(page, employee.email, 'Delete user');
  await dialog.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(
    page.getByText(/^This person reviewed return requests/),
  ).toBeVisible();
});

test('the form checks the email of a user', async ({ page }) => {
  const { email } = await createUser({ name: 'Uma User' });
  const dialog = await openAction(page, email, 'Edit user');
  await dialog.getByLabel('Email').fill('uma@example');
  await dialog.getByRole('button', { name: 'Save Changes' }).click();
  await expect(dialog.getByText('Please enter a valid email')).toBeVisible();
});

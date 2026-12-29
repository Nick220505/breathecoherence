import type { Page } from '@playwright/test';

import { expect, test } from '../fixtures';
import { ageSessions, createOrder, createUser } from '../support/database';
import { PASSWORD } from '../support/users';

const getConfirmation = (page: Page) =>
  page.getByRole('dialog', { name: 'Confirm that it is you' });

test('an administrator writes the password before deleting a person', async ({
  page,
  signInStaff,
}) => {
  const admin = await createUser({ name: 'Paula Password', role: 'ADMIN' });
  const people = [
    await createUser({ name: 'Dora Deleted' }),
    await createUser({ name: 'Dina Deleted' }),
  ];
  await signInStaff(page, admin);
  await ageSessions(admin.id, 20);
  const getRow = (email: string) =>
    page.getByRole('row').filter({ hasText: email });
  const deletePerson = async (email: string) => {
    await getRow(email).getByRole('button', { name: 'Delete user' }).click();
    await page.getByRole('button', { name: 'Delete', exact: true }).click();
  };

  await page.goto('/en/dashboard/users');
  await deletePerson(people[0].email);
  const confirmation = getConfirmation(page);
  await confirmation.getByLabel('Password').fill('not-my-password');
  await confirmation.getByRole('button', { name: 'Confirm' }).click();
  await expect(
    confirmation.getByText('Your password is incorrect.'),
  ).toBeVisible();
  await confirmation.getByLabel('Password').fill(PASSWORD);
  await confirmation.getByRole('button', { name: 'Confirm' }).click();
  await expect(confirmation).toBeHidden();
  await expect(getRow(people[0].email)).toHaveCount(0);

  await deletePerson(people[1].email);
  await expect(getRow(people[1].email)).toHaveCount(0);
  await expect(confirmation).toBeHidden();
});

test('cancelling an order asks for the password and can be given up', async ({
  page,
  signInStaff,
}) => {
  const employee = await createUser({ name: 'Olga Order', role: 'EMPLOYEE' });
  const customer = await createUser({ name: 'Clara Cancelled' });
  const { id } = await createOrder({
    userId: customer.id,
    status: 'PENDING',
    reservedUntil: '2099-01-01',
  });
  await signInStaff(page, employee);
  await ageSessions(employee.id, 20);

  await page.goto('/en/dashboard/orders');
  const row = page.getByRole('row').filter({ hasText: `#${id.slice(0, 8)}` });
  await row.getByRole('button', { name: 'Update order status' }).click();
  const orderDialog = page.getByRole('dialog', { name: 'Update Order Status' });
  await orderDialog.getByRole('combobox').click();
  await page.getByRole('option', { name: 'Cancelled' }).click();
  await orderDialog.getByRole('button', { name: 'Update Status' }).click();
  const confirmation = getConfirmation(page);
  await confirmation.getByRole('button', { name: 'Cancel' }).click();
  await expect(orderDialog.getByText(/^The change was not made/)).toBeVisible();

  await orderDialog.getByRole('button', { name: 'Update Status' }).click();
  await confirmation.getByLabel('Password').fill(PASSWORD);
  await confirmation.getByLabel('Password').press('Enter');
  await expect(row.getByText('Cancelled')).toBeVisible();
});

test('the staff signs in again after a working day', async ({
  page,
  signInStaff,
}) => {
  const employee = await createUser({ name: 'Dana Day', role: 'EMPLOYEE' });
  await signInStaff(page, employee);
  await page.goto('/en/dashboard/orders');
  await expect(page).toHaveURL('/en/dashboard/orders');

  await ageSessions(employee.id, 13 * 60);
  await page.reload();

  await expect(page).toHaveURL('/en/login');
});

import type { Page } from '@playwright/test';

import { expect, test } from '../fixtures';
import { LEAKED_PASSWORD } from '../services/settings';
import { createOrder, createUser } from '../support/database';
import { getSessionFile, PASSWORD, staff } from '../support/users';

test.use({ storageState: getSessionFile('admin') });

const getRow = (page: Page, email: string) =>
  page.getByRole('row').filter({ hasText: email });

test('an administrator creates, promotes and deletes a user', async ({
  page,
}) => {
  const email = `${crypto.randomUUID()}@example.com`;
  await page.goto('/en/dashboard/users');
  await page.getByRole('button', { name: 'Add User' }).click();
  const form = page.getByRole('dialog');
  await form.getByLabel('User Name').fill('Uma User');
  await form.getByLabel('Email').fill(email);
  await form.getByLabel('Password').fill(LEAKED_PASSWORD);
  await form.getByRole('button', { name: 'Create' }).click();
  await expect(
    form.getByText(/^This password appears in a public data leak/),
  ).toBeVisible();
  await form.getByLabel('Password').fill(PASSWORD);
  await form.getByRole('button', { name: 'Create' }).click();
  await expect(page.getByText('User Created')).toBeVisible();
  await expect(getRow(page, email).getByText('Customer')).toBeVisible();

  await getRow(page, email).getByRole('button', { name: 'Edit user' }).click();
  await form.getByLabel('Role').click();
  await page.getByRole('option', { name: 'Employee' }).click();
  await form.getByRole('button', { name: 'Save Changes' }).click();
  await expect(page.getByText('User Updated')).toBeVisible();
  await expect(getRow(page, email).getByText('Employee')).toBeVisible();

  await page.getByRole('link', { name: 'Activity' }).click();
  await expect(page).toHaveURL('/en/dashboard/activity');
  const change = page
    .getByRole('row')
    .filter({ hasText: staff.admin.name })
    .filter({ hasText: 'Role' })
    .first();
  await expect(change).toBeVisible();

  await page.goto('/en/dashboard/users');
  await getRow(page, email)
    .getByRole('button', { name: 'Delete user' })
    .click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByText('User Deleted')).toBeVisible();
  await expect(getRow(page, email)).toHaveCount(0);
});

test('some users are protected', async ({ page }) => {
  const customer = await createUser({ name: 'Olga Orders' });
  await createOrder({ userId: customer.id });
  await page.goto('/en/dashboard/users');
  await getRow(page, customer.email)
    .getByRole('button', { name: 'Delete user' })
    .click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(
    page.getByText('This user has orders and cannot be deleted.'),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).click();

  await getRow(page, customer.email)
    .getByRole('button', { name: 'Edit user' })
    .click();
  await page.getByLabel('Email').fill(staff.employee.email);
  await page.getByRole('button', { name: 'Save Changes' }).click();
  await expect(
    page.getByText('A user with this email already exists.'),
  ).toBeVisible();
  await expect(page.getByLabel('Email')).toBeFocused();
});

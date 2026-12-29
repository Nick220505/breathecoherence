import type { Page } from '@playwright/test';

import { expect, test } from '../fixtures';
import { UNREACHABLE_EMAIL_PREFIX } from '../services/settings';
import { createOrder, createUser } from '../support/database';
import { disconnect } from '../support/network';
import { waitForCode, waitForEmail } from '../support/services';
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

test('changing the email of a person closes the account and tells the old address', async ({
  page,
  signIn,
  openWindow,
}) => {
  const person = await createUser({ name: 'Emma Email', role: 'EMPLOYEE' });
  const personPage = await openWindow();
  await signIn(personPage, person);
  const newEmail = `${crypto.randomUUID()}@example.com`;

  await page.goto('/en/dashboard/users');
  await getRow(page, person.email)
    .getByRole('button', { name: 'Edit user' })
    .click();
  const form = page.getByRole('dialog');
  await form.getByLabel('Email').fill(newEmail);
  await form.getByRole('button', { name: 'Save Changes' }).click();
  await expect(page.getByText('User Updated')).toBeVisible();
  await waitForEmail(person.email, /^The email of your .* account changed$/);

  await personPage.goto('/en/account');
  await expect(personPage).toHaveURL('/en/login');

  await page.goto('/en/dashboard/activity');
  await expect(
    page.getByRole('row').filter({ hasText: newEmail }),
  ).toContainText(person.email);
});

test('a new user creates their own password from the invitation', async ({
  page,
  openWindow,
}) => {
  const email = `${crypto.randomUUID()}@example.com`;
  await page.goto('/en/dashboard/users');
  await page.getByRole('button', { name: 'Add User' }).click();
  const form = page.getByRole('dialog');
  await form.getByLabel('User Name').fill('Ivan Invited');
  await form.getByLabel('Email').fill(email);
  await form.getByRole('button', { name: 'Create' }).click();
  await expect(
    page.getByText('We sent Ivan Invited an email to create their password.'),
  ).toBeVisible();
  const { html } = await waitForEmail(email, /account is ready/);
  const invitationUrl = /href="([^"]*\/en\/forgot-password)"/.exec(html)?.[1];

  const visitor = await openWindow();
  await visitor.goto(invitationUrl ?? '');
  await visitor
    .getByRole('main')
    .getByRole('textbox', { name: 'Email' })
    .fill(email);
  await visitor.getByRole('button', { name: 'Send Reset Code' }).click();
  await visitor
    .getByLabel('Reset code')
    .fill(await waitForCode(email, 'Reset your password'));
  await visitor.getByLabel('New Password', { exact: true }).fill(PASSWORD);
  await visitor.getByLabel('Confirm New Password').fill(PASSWORD);
  await visitor.getByRole('button', { name: 'Reset Password' }).click();
  await expect(visitor).toHaveURL(/\/en\/login/);
});

test('an administrator is told when the invitation is not sent', async ({
  page,
}) => {
  const email = `${UNREACHABLE_EMAIL_PREFIX}-${crypto.randomUUID()}@example.com`;
  await page.goto('/en/dashboard/users');
  await page.getByRole('button', { name: 'Add User' }).click();
  const form = page.getByRole('dialog');
  await form.getByLabel('User Name').fill('Nico Notold');
  await form.getByLabel('Email').fill(email);
  await form.getByRole('button', { name: 'Create' }).click();
  await expect(
    page.getByText(/We could not send the email to Nico Notold/),
  ).toBeVisible();
  await expect(getRow(page, email)).toBeVisible();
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

test('a new user needs a name and an email that nobody uses', async ({
  page,
}) => {
  await page.goto('/en/dashboard/users');
  await page.getByRole('button', { name: 'Add User' }).click();
  const form = page.getByRole('dialog');
  await form.getByRole('button', { name: 'Create' }).click();
  await expect(form.getByLabel('User Name')).toHaveAttribute(
    'aria-invalid',
    'true',
  );

  await form.getByLabel('User Name').fill('Rita Repeated');
  await form.getByLabel('Email').fill(staff.employee.email);
  await form.getByRole('button', { name: 'Create' }).click();
  await expect(
    form.getByText('A user with this email already exists.'),
  ).toBeVisible();

  await disconnect(page, '/api/auth/**');
  await form.getByLabel('Email').fill(`${crypto.randomUUID()}@example.com`);
  await form.getByRole('button', { name: 'Create' }).click();
  await expect(form.getByRole('alert').last()).toBeVisible();
  await expect(form).toBeVisible();
});

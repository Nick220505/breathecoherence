import type { Page } from '@playwright/test';

import { expect, test } from '../fixtures';
import { LEAKED_PASSWORD } from '../services/settings';
import { createOrder, createUser } from '../support/database';
import { disconnect } from '../support/network';
import { waitForCode } from '../support/services';
import { PASSWORD } from '../support/users';

const changePassword = async (
  page: Page,
  newPassword: string,
  confirmation = newPassword,
) => {
  await page.getByLabel('Current password').fill(PASSWORD);
  await page.getByLabel('New password', { exact: true }).fill(newPassword);
  await page.getByLabel('Confirm new password').fill(confirmation);
  await page.getByRole('button', { name: 'Update password' }).click();
};

test('the account forms explain that the server did not answer', async ({
  page,
  customer,
}) => {
  await disconnect(page, '/api/auth/**');
  await page.goto('/en/account');
  await page.getByLabel('Name', { exact: true }).fill('Carla Changed');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(
    page.getByText('We could not update your account. Please try again.'),
  ).toBeVisible();

  await page.getByLabel('New email').fill(`other-${customer.email}`);
  await page.getByRole('button', { name: 'Send code' }).click();
  await expect(
    page.getByText('We could not start the email change. Please try again.'),
  ).toBeVisible();

  await changePassword(page, 'another-password-for-tests');
  await expect(
    page.getByText('We could not update your password. Please try again.'),
  ).toBeVisible();
});

test('the account forms explain what is wrong', async ({ page, customer }) => {
  await page.goto('/en/account');
  await page.getByLabel('New email').fill('carla@example');
  await page.getByRole('button', { name: 'Send code' }).click();
  await expect(page.getByText('Enter a valid email address.')).toBeVisible();

  await page.getByRole('button', { name: 'Update password' }).click();
  await expect(page.getByText('Current password is required.')).toBeVisible();
  await expect(
    page.getByText('Password must be at least 8 characters.'),
  ).toBeVisible();
  await changePassword(page, LEAKED_PASSWORD);
  await expect(
    page.getByText(/^This password appears in a public data leak/),
  ).toBeVisible();
  expect(customer.role).toBe('USER');
});

test('an email change can fail, stop and start again', async ({
  page,
  customer,
}) => {
  const newEmail = `other-${customer.id}@example.com`;
  await page.goto('/en/account');
  await page.getByLabel('New email').fill(newEmail);
  await page.getByRole('button', { name: 'Send code' }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByText('The code must be 6 digits.')).toBeVisible();
  await page
    .getByLabel('Code sent to your current email')
    .fill(
      await waitForCode(customer.email, 'Confirm that this email is yours'),
    );
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Confirm email' }).click();
  await expect(page.getByText('The code must be 6 digits.')).toBeVisible();

  await disconnect(page, '/api/auth/**');
  await page
    .getByLabel('Confirmation code')
    .fill(await waitForCode(newEmail, 'Confirm your new email address'));
  await page.getByRole('button', { name: 'Confirm email' }).click();
  await expect(
    page.getByText('We could not update your email. Please try again.'),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('button', { name: 'Send code' })).toBeVisible();
});

test('the second step explains that the server did not answer', async ({
  page,
  signIn,
}) => {
  await signIn(page, await createUser({ name: 'Elsa', role: 'EMPLOYEE' }));
  await page.goto('/en/account');
  const section = page.getByRole('main');
  const form = section
    .locator('form')
    .filter({ has: page.getByRole('button', { name: 'Continue' }) });
  await section.getByRole('button', { name: 'Set up' }).click();
  await form.getByRole('button', { name: 'Continue' }).click();
  await expect(form.getByText('Enter your password.')).toBeVisible();
  await form.getByRole('button', { name: 'Cancel' }).click();

  await section.getByRole('button', { name: 'Set up' }).click();
  await form.getByLabel('Current password').fill(PASSWORD);
  await form.getByRole('button', { name: 'Continue' }).click();
  await section.getByRole('button', { name: 'Turn on' }).click();
  await expect(section.getByText('Enter the code.')).toBeVisible();
  await disconnect(page, '/api/auth/**');
  await section.getByLabel('Code shown by the app').fill('123456');
  await section.getByRole('button', { name: 'Turn on' }).click();
  await expect(
    section.getByText('We could not check the code. Please try again.'),
  ).toBeVisible();
  await section
    .locator('form')
    .filter({ has: page.getByRole('button', { name: 'Turn on' }) })
    .getByRole('button', { name: 'Cancel' })
    .click();

  await section.getByRole('button', { name: 'Set up' }).click();
  await form.getByLabel('Current password').fill(PASSWORD);
  await form.getByRole('button', { name: 'Continue' }).click();
  await expect(
    form.getByText('We could not complete the change. Please try again.'),
  ).toBeVisible();
});

const openReturnForm = async (page: Page, orderId: string) => {
  await page.goto(`/en/account/orders/${orderId}`);
  await page
    .getByRole('button', { name: 'Request a return or exchange' })
    .click();
  return page.getByRole('dialog');
};

test('the return form checks the units and the reason', async ({
  page,
  customer,
}) => {
  const order = await createOrder({
    userId: customer.id,
    items: [{ quantity: 2 }],
  });
  const dialog = await openReturnForm(page, order.id);
  await dialog.getByLabel(/^Units of/).fill('3');
  await dialog.getByRole('button', { name: 'Send request' }).click();
  await expect(
    dialog.getByText('Enter a whole number between 0 and the available units'),
  ).toBeVisible();
  await expect(dialog.getByText(/^Write a reason of between/)).toBeVisible();

  await dialog.getByLabel(/^Units of/).fill('0');
  await dialog.getByLabel('Reason').fill('It arrived broken');
  await dialog.getByRole('button', { name: 'Send request' }).click();
  await expect(dialog.getByText('Choose at least one unit')).toBeVisible();

  await disconnect(page, '/api/orders/**');
  await dialog.getByLabel(/^Units of/).fill('1');
  await dialog.getByRole('button', { name: 'Send request' }).click();
  await expect(
    dialog.getByText('Could not send the request. Please try again.'),
  ).toBeVisible();
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toHaveCount(0);
});

test('a return already requested in another window is not repeated', async ({
  page,
  customer,
}) => {
  const order = await createOrder({
    userId: customer.id,
    items: [{ quantity: 2 }],
  });
  const otherPage = await page.context().newPage();
  for (const window of [page, otherPage]) {
    const dialog = await openReturnForm(window, order.id);
    await dialog.getByLabel(/^Units of/).fill('1');
    await dialog.getByLabel('Reason').fill('It arrived broken');
  }
  await page.getByRole('button', { name: 'Send request' }).click();
  await expect(page.getByText('Request sent')).toBeVisible();
  await otherPage.getByRole('button', { name: 'Send request' }).click();
  await expect(
    otherPage.getByText('This order already has a request waiting for review.'),
  ).toBeVisible();
});

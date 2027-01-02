import { expect, test } from '../fixtures';
import { waitForCode } from '../support/services';
import { PASSWORD } from '../support/users';

test('a customer changes their name', async ({ page, customer }) => {
  await page.goto('/en/account');
  await expect(page.getByText(`Welcome back, ${customer.name}`)).toBeVisible();
  const name = page.getByLabel('Name', { exact: true });
  await name.fill('');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Name is required.')).toBeVisible();

  await name.fill('Carla Changed');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(
    page.getByText('Your account was updated successfully.'),
  ).toBeVisible();
  await expect(page.getByText('Welcome back, Carla Changed')).toBeVisible();
});

test('a customer changes their email with a code from each address', async ({
  page,
  customer,
}) => {
  const newEmail = `changed-${customer.id}@example.com`;
  await page.goto('/en/account');
  await page.getByLabel('New email').fill(customer.email);
  await page.getByRole('button', { name: 'Send code' }).click();
  await expect(
    page.getByText('This is already your email address.'),
  ).toBeVisible();

  await page.getByLabel('New email').fill(newEmail);
  await page.getByRole('button', { name: 'Send code' }).click();
  const currentEmailCode = page.getByLabel('Code sent to your current email');
  await currentEmailCode.fill('000000');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByText('Invalid confirmation code.')).toBeVisible();

  await currentEmailCode.clear();
  await currentEmailCode.fill(
    await waitForCode(customer.email, 'Confirm that this email is yours'),
  );
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel('Confirmation code').fill('000000');
  await page.getByRole('button', { name: 'Confirm email' }).click();
  await expect(page.getByText('Invalid confirmation code.')).toBeVisible();

  await page.getByLabel('Confirmation code').clear();
  await page
    .getByLabel('Confirmation code')
    .fill(await waitForCode(newEmail, 'Confirm your new email address'));
  await page.getByRole('button', { name: 'Confirm email' }).click();
  await expect(page.getByText('Your email address was updated.')).toBeVisible();
  await expect(page.getByLabel('New email')).toHaveValue(newEmail);
});

test('a customer changes their password', async ({ page, customer }) => {
  await page.goto('/en/account');
  const newPassword = 'another-password-for-tests';
  const fill = async (current: string, confirmation = newPassword) => {
    await page.getByLabel('Current password').fill(current);
    await page.getByLabel('New password', { exact: true }).fill(newPassword);
    await page.getByLabel('Confirm new password').fill(confirmation);
    await page.getByRole('button', { name: 'Update password' }).click();
  };
  await fill(PASSWORD, 'something-else');
  await expect(page.getByText('Passwords do not match.')).toBeVisible();
  await page.getByLabel('New password', { exact: true }).fill('something-else');
  await expect(page.getByText('Passwords do not match.')).toBeHidden();
  await fill('not-my-password');
  await expect(
    page.getByText('Your current password is incorrect.'),
  ).toBeVisible();
  await fill(PASSWORD);
  await expect(page.getByText('Your password was updated.')).toBeVisible();
  expect(customer.role).toBe('USER');
});

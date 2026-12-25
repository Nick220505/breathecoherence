import type { Page } from '@playwright/test';

import { expect, test } from '../fixtures';
import { createUser } from '../support/database';
import { waitForCode } from '../support/services';
import { PASSWORD } from '../support/users';

const fillSignInForm = async (page: Page, email: string, password: string) => {
  await page.goto('/en/login');
  const form = page.getByRole('main').locator('form');
  await form.getByLabel('Email').fill(email);
  await form.getByLabel('Password', { exact: true }).fill(password);
  await form.getByRole('button', { name: 'Sign In' }).click();
};

test('a customer signs in and signs out', async ({ page }) => {
  const { email } = await createUser({ name: 'Sara Session' });
  await fillSignInForm(page, email, 'not-my-password');
  await expect(page.getByText('Invalid email or password')).toBeVisible();

  await fillSignInForm(page, email, PASSWORD);
  await expect(page).not.toHaveURL(/login/);
  await page.getByRole('button', { name: 'Open user menu' }).click();
  await page.getByRole('menuitem', { name: 'Sign Out' }).click();
  await expect(
    page.getByRole('button', { name: 'Sign in or create an account' }),
  ).toBeVisible();

  await page.goto('/en/account');
  await expect(page).toHaveURL('/en/login');
});

test('a visitor opens the forms from the user menu', async ({ page }) => {
  await page.goto('/en');
  const menu = page.getByRole('button', {
    name: 'Sign in or create an account',
  });
  await menu.click();
  await page.getByRole('menuitem', { name: 'Create Account' }).click();
  await expect(page).toHaveURL('/en/register');
  await page.getByRole('main').getByRole('link', { name: 'Sign in' }).click();
  await expect(page).toHaveURL('/en/login');
});

test('the sign-in form explains what is missing', async ({ page }) => {
  await page.goto('/en/login');
  const form = page.getByRole('main').locator('form');
  await form.getByRole('button', { name: 'Sign In' }).click();
  await expect(
    form.getByText('Please enter a valid email address'),
  ).toBeVisible();
  await expect(form.getByText('Password is required')).toBeVisible();
});

test('an account without a confirmed email goes to the confirmation', async ({
  page,
}) => {
  const { email } = await createUser({
    name: 'Paula Pending',
    emailVerified: false,
  });
  await fillSignInForm(page, email, PASSWORD);
  await expect(page).toHaveURL(/\/en\/verify/);

  await page
    .getByRole('textbox')
    .fill(await waitForCode(email, 'Verify your email address'));
  await page.getByRole('button', { name: 'Verify Email' }).click();
  await expect(page).not.toHaveURL(/verify/);
});

test('a suspended account cannot enter', async ({ page }) => {
  const { email } = await createUser({ name: 'Blas Banned', banned: true });
  await fillSignInForm(page, email, PASSWORD);
  await expect(
    page.getByText('Your account has been suspended.'),
  ).toBeVisible();
});

test('a customer resets a forgotten password', async ({ page }) => {
  const { email } = await createUser({ name: 'Flora Forgot' });
  const newPassword = 'another-password-for-tests';
  await page.goto('/en/login');
  await page.getByRole('link', { name: 'Forgot your password?' }).click();
  await expect(page).toHaveURL('/en/forgot-password');
  await page
    .getByRole('main')
    .getByRole('textbox', { name: 'Email' })
    .fill(email);
  await page.getByRole('button', { name: 'Send Reset Code' }).click();
  await expect(page).toHaveURL(/\/en\/reset-password/);

  await page
    .getByLabel('Reset code')
    .fill(await waitForCode(email, 'Reset your password'));
  await page.getByLabel('New Password', { exact: true }).fill(newPassword);
  await page.getByLabel('Confirm New Password').fill('something-else');
  await page.getByRole('button', { name: 'Reset Password' }).click();
  await expect(page.getByText('Passwords do not match')).toBeVisible();
  await page.getByLabel('Confirm New Password').fill(newPassword);
  await page.getByRole('button', { name: 'Reset Password' }).click();

  await expect(page).toHaveURL(/\/en\/login/);
  await fillSignInForm(page, email, newPassword);
  await expect(page).not.toHaveURL(/login/);
});

test('a wrong reset code is not accepted', async ({ page }) => {
  const { email } = await createUser({ name: 'Wanda Wrong' });
  await page.goto('/en/forgot-password');
  await page
    .getByRole('main')
    .getByRole('textbox', { name: 'Email' })
    .fill(email);
  await page.getByRole('button', { name: 'Send Reset Code' }).click();
  await page.getByLabel('Reset code').fill('000000');
  await page.getByLabel('New Password', { exact: true }).fill(PASSWORD);
  await page.getByLabel('Confirm New Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Reset Password' }).click();
  await expect(page.getByText('Invalid verification code')).toBeVisible();
});

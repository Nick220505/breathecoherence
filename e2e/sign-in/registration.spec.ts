import type { Page } from '@playwright/test';

import { expect, test } from '../fixtures';
import { LEAKED_PASSWORD } from '../services/settings';
import { createUser } from '../support/database';
import { waitForCode, waitForEmail } from '../support/services';
import { PASSWORD } from '../support/users';

const getNewEmail = () => `new-${crypto.randomUUID()}@example.com`;

const register = async (page: Page, email: string, password = PASSWORD) => {
  await page.goto('/en/register');
  const form = page.getByRole('main').locator('form');
  await form.getByLabel('Name').fill('Nora New');
  await form.getByLabel('Email').fill(email);
  await form.getByLabel('Password', { exact: true }).fill(password);
  await form.getByLabel('Confirm Password').fill(password);
  await form.getByRole('button', { name: 'Create Account' }).click();
};

test('a visitor creates an account and confirms the email', async ({
  page,
}) => {
  const email = getNewEmail();
  await register(page, email);
  await expect(page).toHaveURL(/\/en\/verify/);
  await expect(page.getByText(email)).toBeVisible();

  const code = page.getByRole('textbox');
  await code.fill('000000');
  await page.getByRole('button', { name: 'Verify Email' }).click();
  await expect(page.getByText('Invalid verification code')).toBeVisible();

  await code.clear();
  await code.fill(await waitForCode(email, 'Verify your email address'));
  await page.getByRole('button', { name: 'Verify Email' }).click();
  await expect(
    page.getByRole('button', { name: 'Open user menu' }),
  ).toBeVisible();
});

test('a visitor asks for a second code', async ({ page }) => {
  const email = getNewEmail();
  await register(page, email);
  await expect(page).toHaveURL(/\/en\/verify/);
  await page.getByRole('button', { name: 'Send a new code' }).click();
  await expect(
    page.getByText('We sent a new code to your email.'),
  ).toBeVisible();
});

test('a password from a public leak is not accepted', async ({ page }) => {
  await register(page, getNewEmail(), LEAKED_PASSWORD);
  await expect(
    page.getByText(/This password appears in a public data leak/),
  ).toBeVisible();
});

test('the registration form explains what is wrong', async ({ page }) => {
  await page.goto('/en/register');
  const form = page.getByRole('main').locator('form');
  await form.getByLabel('Email').fill('nora@example');
  await form.getByLabel('Password', { exact: true }).fill('short');
  await form.getByLabel('Confirm Password').fill('different');
  await form.getByRole('button', { name: 'Create Account' }).click();

  await expect(form.getByText('Name is required')).toBeVisible();
  await expect(
    form.getByText('Please enter a valid email address'),
  ).toBeVisible();
  await expect(
    form.getByText('Password must be at least 8 characters'),
  ).toBeVisible();
});

test('an email that already has an account receives a notice', async ({
  page,
}) => {
  const { email } = await createUser({ name: 'Eva Existing' });
  await register(page, email);
  await expect(page).toHaveURL(/\/en\/verify/);
  await waitForEmail(email, /You already have a .* account/);
});

test('a person whose email was already confirmed is sent to sign in', async ({
  page,
}) => {
  const { email } = await createUser({ name: 'Carla Confirmed' });
  await register(page, email);
  await expect(page).toHaveURL(/\/en\/verify/);
  await page.getByRole('button', { name: 'Send a new code' }).click();

  const code = await waitForCode(email, /verify|confirm/i);
  await page.getByRole('textbox').fill(code);
  await page.getByRole('button', { name: 'Verify Email' }).click();

  await expect(page).toHaveURL(/\/en\/login/);
  await expect(
    page.getByText('This email was already confirmed. Sign in to continue.'),
  ).toBeVisible();
});

test('the visitor is told when the email cannot be sent', async ({ page }) => {
  await register(page, `unreachable-${crypto.randomUUID()}@example.com`);
  await expect(
    page.getByText(/We could not send you the email to continue/),
  ).toBeVisible();
});

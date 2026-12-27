import type { Page } from '@playwright/test';

import { requestLimits } from '@/features/request-limits/constants';

import { expect, test } from '../fixtures';
import { SITE_URL } from '../services/settings';
import { getAddressHeaders } from '../support/address';
import { getAuthenticatorCode } from '../support/authenticator';
import { createUser } from '../support/database';
import { disconnect } from '../support/network';
import { waitForCode } from '../support/services';
import { PASSWORD } from '../support/users';

const fillSignInForm = async (page: Page, email: string) => {
  await page.goto('/en/login');
  const form = page.getByRole('main').locator('form');
  await form.getByLabel('Email').fill(email);
  await form.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await form.getByRole('button', { name: 'Sign In' }).click();
};

test('the forms of a new account explain that the server did not answer', async ({
  page,
}) => {
  const { email } = await createUser({
    name: 'Paula Pending',
    emailVerified: false,
  });
  await fillSignInForm(page, email);
  await expect(page).toHaveURL(/\/en\/verify/);
  await page.getByRole('button', { name: 'Verify Email' }).click();
  await expect(
    page.getByText('Verification code must be 6 digits'),
  ).toBeVisible();

  await disconnect(page, '/api/auth/**');
  await page.getByRole('textbox').fill('123456');
  await page.getByRole('button', { name: 'Verify Email' }).click();
  await expect(
    page.getByText('Verification failed. Please try again.'),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Send a new code' }).click();
  await expect(page.getByText(/^We could not send a new code/)).toBeVisible();

  await page.goto('/en/register');
  const form = page.getByRole('main').locator('form');
  await form.getByLabel('Name').fill('Nora New');
  await form.getByLabel('Email').fill('nora@example.com');
  await form.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await form.getByLabel('Confirm Password').fill(PASSWORD);
  await form.getByRole('button', { name: 'Create Account' }).click();
  await expect(
    form.getByText('Registration failed. Please try again.'),
  ).toBeVisible();
});

test('signing in explains that the server did not answer', async ({ page }) => {
  await disconnect(page, '/api/auth/**');
  await fillSignInForm(page, 'nobody@example.com');
  await expect(
    page.getByText('Sign in failed. Please try again.'),
  ).toBeVisible();
});

test('the forms explain the limits of an account', async ({ page }) => {
  const { email } = await createUser({ name: 'Lucas Locked' });
  const guess = () =>
    page.request.post('/api/auth/sign-in/email', {
      headers: { Origin: SITE_URL, ...getAddressHeaders() },
      data: { email, password: 'wrong-password' },
    });
  const [{ maxRequests: maxSignIns }] = requestLimits['sign-in'];
  for (let attempt = 0; attempt < maxSignIns; attempt += 1)
    expect((await guess()).status()).toBe(401);

  await fillSignInForm(page, email);
  await expect(page.getByText(/^Too many attempts to sign in/)).toBeVisible();

  const [{ maxRequests: maxCodes }] = requestLimits['code-email'];
  for (let code = 0; code < maxCodes; code += 1)
    await expect(
      await page.request.post('/api/auth/email-otp/request-password-reset', {
        headers: { Origin: SITE_URL, ...getAddressHeaders() },
        data: { email },
      }),
    ).toBeOK();
  await page.goto('/en/forgot-password');
  await page
    .getByRole('main')
    .getByRole('textbox', { name: 'Email' })
    .fill(email);
  await page.getByRole('button', { name: 'Send Reset Code' }).click();
  await expect(
    page.getByText(/^We already sent several codes to this email/),
  ).toBeVisible();
});

test('resetting a password explains what is wrong', async ({ page }) => {
  const { email } = await createUser({ name: 'Flora Forgot' });
  await page.goto('/en/forgot-password');
  const emailField = page
    .getByRole('main')
    .getByRole('textbox', { name: 'Email' });
  await emailField.fill('flora@example');
  await page.getByRole('button', { name: 'Send Reset Code' }).click();
  await expect(
    page.getByText('Please enter a valid email address'),
  ).toBeVisible();
  await emailField.fill(email);
  await page.getByRole('button', { name: 'Send Reset Code' }).click();
  await expect(page).toHaveURL(/\/en\/reset-password/);

  await page.getByRole('button', { name: 'Reset Password' }).click();
  await expect(page.getByText('The code must be 6 digits')).toBeVisible();
  await disconnect(page, '/api/auth/**');
  await page
    .getByLabel('Reset code')
    .fill(await waitForCode(email, 'Reset your password'));
  await page.getByLabel('New Password', { exact: true }).fill(PASSWORD);
  await page.getByLabel('Confirm New Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Reset Password' }).click();
  await expect(
    page.getByText('We could not reset your password. Please try again.'),
  ).toBeVisible();

  await page.getByRole('link', { name: 'Request a new code' }).click();
  await expect(page).toHaveURL('/en/forgot-password');
  await emailField.fill(email);
  await page.getByRole('button', { name: 'Send Reset Code' }).click();
  await expect(
    page.getByText('We could not send the reset code. Please try again.'),
  ).toBeVisible();
});

test('the second step accepts the code of the app', async ({
  page,
  signIn,
  openWindow,
}) => {
  const employee = await createUser({ name: 'Elsa', role: 'EMPLOYEE' });
  const setupPage = await openWindow();
  await signIn(setupPage, employee);
  const response = await setupPage.request.post('/api/auth/two-factor/enable', {
    headers: { Origin: SITE_URL },
    data: { password: PASSWORD },
  });
  await expect(response).toBeOK();
  const { totpURI }: { totpURI: string } = await response.json();
  const key = new URL(totpURI).searchParams.get('secret') ?? '';
  await expect(
    await setupPage.request.post('/api/auth/two-factor/verify-totp', {
      headers: { Origin: SITE_URL },
      data: { code: getAuthenticatorCode(key) },
    }),
  ).toBeOK();

  await fillSignInForm(page, employee.email);
  await expect(
    page.getByRole('heading', { name: 'Two-step sign-in' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByText('Enter the code.')).toBeVisible();
  await page.getByRole('button', { name: 'Back', exact: true }).click();

  await fillSignInForm(page, employee.email);
  await page.route('**/api/auth/two-factor/**', (route) => route.abort());
  await page.getByLabel('Code', { exact: true }).fill('123456');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(
    page.getByText('We could not check the code. Please try again.'),
  ).toBeVisible();
  await page.unroute('**/api/auth/two-factor/**');
  await page.getByRole('button', { name: 'Use a backup code' }).click();
  await page.getByRole('button', { name: 'Use the app' }).click();
  await page
    .getByLabel('Code', { exact: true })
    .fill(getAuthenticatorCode(key));
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page).not.toHaveURL(/login/);
});

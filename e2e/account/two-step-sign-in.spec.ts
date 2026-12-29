import { setTimeout } from 'node:timers/promises';

import type { Page } from '@playwright/test';

import { expect, test } from '../fixtures';
import { getAuthenticatorCode } from '../support/authenticator';
import { createUser } from '../support/database';
import { PASSWORD } from '../support/users';

const SLOW_RESPONSE_MS = 1_000;

/** The page also has the form that changes the password. */
const getPasswordField = (page: Page) =>
  page
    .locator('form')
    .filter({ has: page.getByRole('button', { name: 'Continue' }) })
    .getByLabel('Current password');

test('an administrator turns on the second step before using the dashboard', async ({
  page,
  signIn,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const admin = await createUser({ name: 'Nadia Newadmin', role: 'ADMIN' });
  await signIn(page, admin);
  await page.goto('/en/dashboard');
  await expect(page).toHaveURL(/\/en\/account/);
  await expect(
    page.getByText(/^Set it up to use the tools of the staff/),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Set up' }).click();
  const section = page.getByRole('main');
  await getPasswordField(page).fill('not-my-password');
  await section.getByRole('button', { name: 'Continue' }).click();
  await expect(
    section.getByText('Your current password is incorrect.'),
  ).toBeVisible();
  await getPasswordField(page).fill(PASSWORD);
  await section.getByRole('button', { name: 'Continue' }).click();

  await expect(
    page.getByRole('img', { name: 'QR code for the authenticator app' }),
  ).toBeVisible();
  const key = (await section.locator('code').first().innerText()).replaceAll(
    /\s/g,
    '',
  );
  await section.getByLabel('Code shown by the app').fill('000000');
  await section.getByRole('button', { name: 'Turn on' }).click();
  await expect(section.getByText(/^That code is not correct/)).toBeVisible();
  await section
    .getByLabel('Code shown by the app')
    .fill(getAuthenticatorCode(key));
  await section.getByRole('button', { name: 'Turn on' }).click();

  await expect(
    page.getByText(/^Save these codes in a safe place/),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Copy codes' }).click();
  await expect(page.getByText('Codes copied.')).toBeVisible();
  const [backupCode] = (
    await page.evaluate(() => navigator.clipboard.readText())
  ).split(/\s+/);
  await page.getByRole('button', { name: 'I saved them' }).click();
  await expect(section.getByText('Two-step sign-in is on.')).toBeVisible();

  await page.goto('/en');
  await page.getByRole('button', { name: 'Open user menu' }).click();
  await page.getByRole('menuitem', { name: 'Sign Out' }).click();
  await expect(
    page.getByRole('button', { name: 'Sign in or create an account' }),
  ).toBeVisible();
  await page.goto('/en/login');
  await page.getByRole('main').getByLabel('Email').fill(admin.email);
  await page
    .getByRole('main')
    .getByLabel('Password', { exact: true })
    .fill(PASSWORD);
  await page.getByRole('main').getByRole('button', { name: 'Sign In' }).click();
  await expect(
    page.getByRole('heading', { name: 'Two-step sign-in' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Use a backup code' }).click();
  await page.getByLabel('Backup code').fill('not-a-code');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(
    page.getByText(/^That backup code is not correct/),
  ).toBeVisible();
  await page.getByLabel('Backup code').fill(backupCode);
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page).not.toHaveURL(/login/);

  await page.goto('/en/dashboard');
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
});

test('an administrator opens the setup with one click while the scripts are slow', async ({
  page,
  signIn,
  context,
}) => {
  await signIn(page, await createUser({ name: 'Sol Slow', role: 'ADMIN' }));
  await context.route(/\/en\/account$|\.js$/, async (route) => {
    await setTimeout(SLOW_RESPONSE_MS);
    await route.fallback();
  });
  await page.goto('/en/dashboard');

  await page.getByRole('button', { name: 'Set up' }).click();

  await expect(getPasswordField(page)).toBeVisible();
});

test('an employee turns the second step on and off', async ({
  page,
  signIn,
}) => {
  await signIn(page, await createUser({ name: 'Elsa', role: 'EMPLOYEE' }));
  await page.goto('/en/account');
  const section = page.getByRole('main');
  await expect(
    section.getByText(/^Set it up to use the tools of the staff/),
  ).toBeVisible();
  await page.goto('/en/dashboard');
  await expect(page).toHaveURL('/en/account');
  await section.getByRole('button', { name: 'Set up' }).click();
  await getPasswordField(page).fill(PASSWORD);
  await section.getByRole('button', { name: 'Continue' }).click();
  const key = (await section.locator('code').first().innerText()).replaceAll(
    /\s/g,
    '',
  );
  await section
    .getByLabel('Code shown by the app')
    .fill(getAuthenticatorCode(key));
  await section.getByRole('button', { name: 'Turn on' }).click();
  await page.getByRole('button', { name: 'I saved them' }).click();

  await section.getByRole('button', { name: 'New backup codes' }).click();
  await getPasswordField(page).fill(PASSWORD);
  await section.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'I saved them' }).click();

  await section.getByRole('button', { name: 'Turn off' }).click();
  await getPasswordField(page).fill(PASSWORD);
  await section.getByRole('button', { name: 'Continue' }).click();
  await expect(section.getByText('Two-step sign-in is off.')).toBeVisible();
});

test('a wrong password changes nothing in the second step', async ({
  page,
  signInStaff,
}) => {
  await signInStaff(page, await createUser({ name: 'Wes', role: 'EMPLOYEE' }));
  await page.goto('/en/account');

  for (const change of ['New backup codes', 'Turn off']) {
    await page.getByRole('button', { name: change }).click();
    await getPasswordField(page).fill('not-my-password');
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(
      page.getByText('Your current password is incorrect.'),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByText('Two-step sign-in is on.')).toBeVisible();
  }
});

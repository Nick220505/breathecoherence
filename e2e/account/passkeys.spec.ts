import type { Page } from '@playwright/test';

import { expect, test } from '../fixtures';
import { ageSessions, createUser } from '../support/database';
import { disconnect } from '../support/network';
import { PASSWORD } from '../support/users';

/** A device that recognizes its owner without asking anything. */
const connectDevice = async (page: Page) => {
  const browser = await page.context().newCDPSession(page);
  await browser.send('WebAuthn.enable');
  await browser.send('WebAuthn.addVirtualAuthenticator', {
    options: {
      protocol: 'ctap2',
      transport: 'internal',
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  });
};

test('an employee saves a passkey, signs in with it and removes it', async ({
  page,
  signInStaff,
}) => {
  const employee = await createUser({
    name: 'Petra Passkey',
    role: 'EMPLOYEE',
  });
  await connectDevice(page);
  await signInStaff(page, employee);
  await ageSessions(employee.id, 20);
  await page.goto('/en/account');

  await page.getByRole('button', { name: 'Add a passkey' }).click();
  const confirmation = page.getByRole('dialog', {
    name: 'Confirm that it is you',
  });
  await confirmation.getByLabel('Password').fill(PASSWORD);
  await confirmation.getByRole('button', { name: 'Confirm' }).click();
  const removal = page.getByRole('button', { name: 'Remove Passkey' });
  await expect(removal).toBeVisible();

  await page.context().clearCookies();
  await page.goto('/en/login');
  await page.getByRole('button', { name: 'Staff: use a passkey' }).click();
  await expect(page).toHaveURL('/en');
  await page.goto('/en/dashboard/orders');
  await expect(page).toHaveURL('/en/dashboard/orders');

  await page.goto('/en/account');
  await removal.click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByText('You have no passkeys yet.')).toBeVisible();

  await page.context().clearCookies();
  await page.goto('/en/login');
  await page.getByRole('button', { name: 'Staff: use a passkey' }).click();
  await expect(
    page.getByText(/^This passkey is no longer in any account/),
  ).toBeVisible();
});

test('a customer has no passkeys', async ({ page, customer }) => {
  await page.goto('/en/account');

  await expect(page.getByText(`Welcome back, ${customer.name}`)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Password' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add a passkey' })).toHaveCount(
    0,
  );
});

test('the passkey section explains what did not work', async ({
  page,
  signInStaff,
}) => {
  const therapist = await createUser({ name: 'Tina Twice', role: 'THERAPIST' });
  await connectDevice(page);
  await signInStaff(page, therapist);
  await page.goto('/en/account');
  const addButton = page.getByRole('button', { name: 'Add a passkey' });

  await addButton.click();
  await expect(
    page.getByRole('button', { name: 'Remove Passkey' }),
  ).toBeVisible();
  await addButton.click();
  await expect(
    page.getByText('This device already has a passkey for your account.'),
  ).toBeVisible();

  await disconnect(page, '/api/auth/**');
  await page.getByRole('button', { name: 'Remove Passkey' }).click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(
    page.getByText('The passkey was not removed. Please try again.'),
  ).toBeVisible();
});

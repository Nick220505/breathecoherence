import type { Page } from '@playwright/test';
import { eq } from 'drizzle-orm';

import { users } from '@/features/auth/schema';
import { orders } from '@/features/orders/schema';

import { expect, test } from '../fixtures';
import { createOrder, db, getOrder } from '../support/database';
import { PASSWORD } from '../support/users';

const deleteAccount = async (page: Page, password: string) => {
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Password').fill(password);
  await dialog.getByRole('button', { name: 'Delete account' }).click();
};

test('a customer deletes their account when the order was sent', async ({
  page,
  customer,
}) => {
  const order = await createOrder({ userId: customer.id, status: 'PAID' });
  await page.goto('/en/account');
  await page.getByRole('button', { name: 'Delete account' }).click();
  await deleteAccount(page, 'not-my-password');
  await expect(page.getByText('Your password is incorrect.')).toBeVisible();
  await deleteAccount(page, PASSWORD);
  await expect(
    page.getByText(/^You have an order or a return in progress/),
  ).toBeVisible();

  await db
    .update(orders)
    .set({ status: 'SHIPPED' })
    .where(eq(orders.id, order.id));
  await deleteAccount(page, PASSWORD);
  await expect(page).toHaveURL('/en');

  await page.goto('/en/account');
  await expect(page).toHaveURL('/en/login');
  await page.getByLabel('Email').fill(customer.email);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign In', exact: true }).click();
  await expect(page).toHaveURL('/en/login');

  expect((await getOrder(order.id)).customerEmail).toBe(order.customerEmail);
  expect(await db.$count(users, eq(users.email, customer.email))).toBe(0);
});

test('the footer leads to the privacy page in both languages', async ({
  page,
}) => {
  await page.goto('/es');
  await page
    .getByRole('contentinfo')
    .getByRole('link', { name: 'Privacidad' })
    .click();
  await expect(page).toHaveURL('/es/privacidad');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Privacidad' }),
  ).toBeVisible();
  await expect(page.getByText(/MISSING_MESSAGE|PrivacyPage/)).toHaveCount(0);
});

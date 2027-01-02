import type { Page } from '@playwright/test';
import { eq } from 'drizzle-orm';

import { orders } from '@/features/orders/schema';
import { products } from '@/features/products/schema';

import { expect, test } from '../fixtures';
import { db } from '../support/database';
import { ACCEPTED_CARD } from '../support/payment-scripts';
import { fillAddress, goToCheckoutWith } from '../support/shopping';

/** Somebody else takes the last unit while the customer writes the card. */
const payForTheLastUnit = async (
  page: Page,
  productId: string,
  customerId: string,
) => {
  await goToCheckoutWith(page, productId);
  await fillAddress(page);
  await page.getByLabel('Card number').fill(ACCEPTED_CARD);
  await page.route('**/fake-stripe-payment/*', async (route) => {
    await db
      .update(products)
      .set({ stock: 0 })
      .where(eq(products.id, productId));
    await route.fallback();
  });
  await page.getByRole('button', { name: 'Pay Now' }).click();
  await expect(page.getByText(/^We received your payment, but/)).toBeVisible();
  const [order] = await db
    .select()
    .from(orders)
    .where(eq(orders.userId, customerId));
  return order;
};

const openStatusDialog = async (
  openWindow: (role: 'employee') => Promise<Page>,
  orderId: string,
) => {
  const staff = await openWindow('employee');
  await staff.goto('/en/dashboard/orders');
  await staff.getByRole('button', { name: 'Open notifications' }).click();
  await expect(
    staff.getByRole('article').filter({ hasText: orderId.slice(0, 8) }),
  ).toBeVisible();
  await staff.keyboard.press('Escape');
  const row = staff
    .getByRole('row')
    .filter({ hasText: `#${orderId.slice(0, 8)}` });
  await row.getByRole('button', { name: 'Update order status' }).click();
  await expect(
    staff.getByText(/^The customer already paid for this order/),
  ).toBeVisible();
  await staff.getByRole('dialog').getByRole('combobox').click();
  return { staff, row };
};

test('an order paid without stock is completed when units arrive', async ({
  page,
  customer,
  createProduct,
  openWindow,
}) => {
  const product = await createProduct({ stock: 1 });
  const order = await payForTheLastUnit(page, product.id, customer.id);
  const { staff, row } = await openStatusDialog(openWindow, order.id);
  await staff.getByRole('option', { name: 'Paid' }).click();
  await staff.getByRole('button', { name: 'Update Status' }).click();
  await expect(
    staff.getByText(/^There is not enough stock for this order/),
  ).toBeVisible();

  await db
    .update(products)
    .set({ stock: 3 })
    .where(eq(products.id, product.id));
  await staff.getByRole('button', { name: 'Update Status' }).click();
  await expect(row.getByText('Paid', { exact: true })).toBeVisible();
});

test('an order paid without stock is cancelled and refunded', async ({
  page,
  customer,
  createProduct,
  openWindow,
}) => {
  const product = await createProduct({ stock: 1 });
  const order = await payForTheLastUnit(page, product.id, customer.id);
  const { staff, row } = await openStatusDialog(openWindow, order.id);
  await staff.getByRole('option', { name: 'Cancelled' }).click();
  await staff.getByRole('button', { name: 'Update Status' }).click();
  await expect(row.getByText('Cancelled')).toBeVisible();

  await page.goto(`/en/account/orders/${order.id}`);
  await expect(page.getByText(/^Refund sent/).first()).toBeVisible();
});

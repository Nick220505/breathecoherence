import type { Page } from '@playwright/test';
import { eq } from 'drizzle-orm';

import { orderItems, type Order } from '@/features/orders/schema';
import type { PaymentInsert } from '@/features/payments/schema';

import { expect, test } from '../fixtures';
import {
  PENDING_REFUND_MARK,
  REJECTED_REFUND_MARK,
  SITE_URL,
} from '../services/settings';
import { createOrder, createUser, db } from '../support/database';
import { getSessionFile } from '../support/users';

test.use({ storageState: getSessionFile('employee') });

const getRow = (page: Page, { id }: Order) =>
  page.getByRole('row').filter({ hasText: `#${id.slice(0, 8)}` });

const changeStatus = async (page: Page, order: Order, status: string) => {
  await getRow(page, order)
    .getByRole('button', { name: 'Update order status' })
    .click();
  await page.getByRole('dialog').getByRole('combobox').click();
  await page.getByRole('option', { name: status }).click();
  await page.getByRole('button', { name: 'Update Status' }).click();
};

test('a reserved order is paid and then shipped', async ({
  page,
  createProduct,
}) => {
  const customer = await createUser({ name: 'Rita Reserved' });
  const product = await createProduct();
  const order = await createOrder({
    userId: customer.id,
    status: 'PENDING',
    reservedUntil: '2099-01-01',
    items: [{ productId: product.id }],
  });
  await page.goto('/en/dashboard/orders');
  await getRow(page, order)
    .getByRole('button', { name: 'Update order status' })
    .click();
  await expect(
    page.getByText(/^The items of this order are reserved/),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).click();

  await changeStatus(page, order, 'Paid');
  await expect(page.getByText('Order Status Updated').first()).toBeVisible();
  await expect(getRow(page, order).getByText('Paid')).toBeVisible();
  await changeStatus(page, order, 'Shipped');
  await expect(getRow(page, order).getByText('Shipped')).toBeVisible();
  await expect(
    getRow(page, order).getByRole('button', { name: 'Update order status' }),
  ).toBeDisabled();
});

test('a cancelled reservation cannot be changed from an old window', async ({
  page,
  openWindow,
}) => {
  const customer = await createUser({ name: 'Rita Reserved' });
  const order = await createOrder({
    userId: customer.id,
    status: 'PENDING',
    reservedUntil: '2099-01-01',
  });
  const oldWindow = await openWindow('employee');
  await page.goto('/en/dashboard/orders');
  await oldWindow.goto('/en/dashboard/orders');
  await changeStatus(page, order, 'Cancelled');
  await expect(getRow(page, order).getByText('Cancelled')).toBeVisible();

  await changeStatus(oldWindow, order, 'Paid');
  await expect(
    oldWindow.getByText(/^This order can no longer change to that status/),
  ).toBeVisible();
});

test('the staff reads the details of an order', async ({ page }) => {
  const customer = await createUser({ name: 'Rita Reserved' });
  const order = await createOrder({
    userId: customer.id,
    notes: 'Leave it with the neighbour',
    items: [{ productName: 'Agrimony', base: 'water' }],
  });
  await page.goto('/en/dashboard/orders');
  await getRow(page, order)
    .getByRole('button', { name: 'View order details' })
    .click();
  const details = page.getByRole('dialog');
  await expect(details.getByText('Leave it with the neighbour')).toBeVisible();
  await expect(details.getByText(/Agrimony/)).toBeVisible();
  await expect(details.getByText('1 Test Street')).toBeVisible();
});

test('the details of a reservation say until when it waits', async ({
  page,
}) => {
  const customer = await createUser({ name: 'Rita Reserved' });
  const order = await createOrder({
    userId: customer.id,
    status: 'PENDING',
    reservedUntil: '2099-01-01',
    shippingAddress: null,
  });
  await page.goto('/en/dashboard/orders');
  await getRow(page, order)
    .getByRole('button', { name: 'View order details' })
    .click();
  const details = page.getByRole('dialog');
  await expect(details.getByText('Reserved Until')).toBeVisible();
  await expect(
    details.getByText(/^This order was created before delivery details/),
  ).toBeVisible();
});

const createApprovedReturn = async (
  page: Page,
  openWindow: () => Promise<Page>,
  signIn: (page: Page, user: { email: string }) => Promise<void>,
  payment?: Pick<PaymentInsert, 'provider' | 'providerPaymentId'>,
) => {
  const customer = await createUser({ name: 'Rosa Return' });
  const order = await createOrder({
    userId: customer.id,
    paymentMethod: payment ? 'CARD' : 'PHYSICAL',
    payment: payment && { ...payment, amountCents: 2_120 },
  });
  const [item] = await db
    .select()
    .from(orderItems)
    .where(eq(orderItems.orderId, order.id));
  const customerPage = await openWindow();
  await signIn(customerPage, customer);
  const request = await customerPage.request.post(
    `/api/orders/${order.id}/return-requests`,
    {
      headers: { Origin: SITE_URL },
      data: {
        type: 'RETURN',
        reason: 'It arrived broken',
        items: [{ orderItemId: item.id, quantity: 1 }],
      },
    },
  );
  await expect(request).toBeOK();
  await page.goto('/en/dashboard/orders');
  await page.getByRole('button', { name: 'Open notifications' }).click();
  await page
    .getByRole('article')
    .filter({ hasText: `order #${order.id.slice(0, 8)}` })
    .getByRole('button', { name: 'Approve' })
    .click();
  await expect(page.getByText(/^Return approved/)).toBeVisible();
  await page.keyboard.press('Escape');
  await page.reload();
  await getRow(page, order)
    .getByRole('button', { name: 'View order details' })
    .click();
  return { customer, customerPage, order };
};

test('a return without an online payment is refunded by hand', async ({
  page,
  openWindow,
  signIn,
}) => {
  await createApprovedReturn(page, openWindow, signIn);
  await expect(
    page.getByText(/^There is no card or PayPal payment to refund/),
  ).toBeVisible();
  await page.getByRole('button', { name: 'I gave the money back' }).click();
  await expect(page.getByText('The refund is complete.')).toBeVisible();
  await expect(page.getByText('Refunded by hand')).toBeVisible();
});

const providers: PaymentInsert['provider'][] = ['STRIPE', 'PAYPAL'];

for (const provider of providers) {
  test(`a refund that ${provider} rejects can be finished by hand`, async ({
    page,
    openWindow,
    signIn,
  }) => {
    await createApprovedReturn(page, openWindow, signIn, {
      provider,
      providerPaymentId: `${REJECTED_REFUND_MARK}-${crypto.randomUUID()}`,
    });
    const details = page.getByRole('dialog');
    await expect(details.getByText(/rejected the refund$/)).toBeVisible();
    await expect(details.getByText(/^Reason:/)).toBeVisible();
    await details.getByRole('button', { name: 'Try again' }).click();
    await expect(
      page.locator('[data-sonner-toast]').getByText(/rejected the refund/),
    ).toBeVisible();
    await details
      .getByRole('button', { name: 'I gave the money back' })
      .click();
    await expect(details.getByText('Refunded by hand')).toBeVisible();
  });

  test(`the staff checks a refund that ${provider} is processing`, async ({
    page,
    openWindow,
    signIn,
  }) => {
    await createApprovedReturn(page, openWindow, signIn, {
      provider,
      providerPaymentId: `${PENDING_REFUND_MARK}-${crypto.randomUUID()}`,
    });
    const details = page.getByRole('dialog');
    await expect(details.getByText(/is processing the refund$/)).toBeVisible();
    await details.getByRole('button', { name: 'Check status' }).click();
    await expect(
      page.locator('[data-sonner-toast]').getByText(/is processing the refund/),
    ).toBeVisible();
  });
}

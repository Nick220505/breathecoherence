import { expect, test } from '../fixtures';
import { createOrder, createUser } from '../support/database';

test('a customer without orders is sent to the store', async ({
  page,
  customer,
}) => {
  await page.goto('/en/account/orders');
  await expect(page.getByText('No Orders Yet', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Browse Products' }).click();
  await expect(page).toHaveURL('/en/store');
  expect(customer.role).toBe('USER');
});

test('a customer sees only their own orders', async ({ page, customer }) => {
  const other = await createUser({ name: 'Oscar Other' });
  const otherOrder = await createOrder({ userId: other.id });
  await createOrder({
    userId: customer.id,
    items: [
      { productName: 'Seed of Life', quantity: 2, priceCents: 1_000 },
      { productName: 'Agrimony', base: 'water' },
    ],
    totalCents: 4_240,
  });
  await page.goto('/en/account/orders');
  await expect(page.getByRole('link', { name: 'View Details' })).toHaveCount(1);
  await expect(page.getByText('$42.40')).toBeVisible();
  await page.getByRole('link', { name: 'View Details' }).click();
  await expect(page.getByText('Base: Water')).toBeVisible();
  await expect(page.getByText('1 Test Street')).toBeVisible();

  await page.goto(`/en/account/orders/${otherOrder.id}`);
  await expect(page.getByText('Order Not Found')).toBeVisible();
});

test('a return goes from the request to the refund', async ({
  page,
  customer,
  openWindow,
}) => {
  const order = await createOrder({
    userId: customer.id,
    customerName: customer.name,
    items: [{ quantity: 2 }],
    totalCents: 4_240,
    paymentMethod: 'CARD',
    payment: {
      provider: 'STRIPE',
      providerPaymentId: `pi_${customer.id}`,
      amountCents: 4_240,
    },
  });
  await page.goto(`/en/account/orders/${order.id}`);
  await page
    .getByRole('button', { name: 'Request a return or exchange' })
    .click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Send request' }).click();
  await expect(
    dialog
      .getByText(/Write a reason of between|Choose at least one unit/)
      .first(),
  ).toBeVisible();
  await dialog.getByLabel(/^Units of/).fill('1');
  await dialog.getByLabel('Reason').fill('The figure arrived broken');
  await dialog.getByRole('button', { name: 'Send request' }).click();
  await expect(page.getByText('Waiting for review').first()).toBeVisible();

  const staff = await openWindow('employee');
  await staff.goto('/en/dashboard');
  await staff.getByRole('button', { name: 'Open notifications' }).click();
  const notice = staff
    .getByRole('article')
    .filter({ hasText: `order #${order.id.slice(0, 8)}` })
    .filter({ hasText: 'requested a return' });
  await notice.getByRole('button', { name: 'Approve' }).click();
  await expect(
    staff.getByText(/is on its way back to the customer/),
  ).toBeVisible();

  await page.reload();
  await expect(page.getByText('Approved').first()).toBeVisible();
  await expect(page.getByText(/^Refund sent/).first()).toBeVisible();
});

test('an exchange can be declined', async ({ page, customer, openWindow }) => {
  const order = await createOrder({
    userId: customer.id,
    customerName: customer.name,
  });
  await page.goto(`/en/account/orders/${order.id}`);
  await page
    .getByRole('button', { name: 'Request a return or exchange' })
    .click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('radio', { name: 'Exchange' }).click();
  await dialog.getByLabel(/^Units of/).fill('1');
  await dialog.getByLabel('Reason').fill('I prefer another colour');
  await dialog.getByRole('button', { name: 'Send request' }).click();
  await expect(page.getByText('Waiting for review').first()).toBeVisible();

  const staff = await openWindow('employee');
  await staff.goto('/en/dashboard');
  await staff.getByRole('button', { name: 'Open notifications' }).click();
  const notice = staff
    .getByRole('article')
    .filter({ hasText: `order #${order.id.slice(0, 8)}` })
    .filter({ hasText: 'requested an exchange' });
  await notice.getByRole('button', { name: 'Decline' }).click();
  await expect(staff.getByText('Request declined.')).toBeVisible();

  await page.reload();
  await expect(page.getByText('Declined').first()).toBeVisible();
});

test('a visitor signs in before seeing any order', async ({ page }) => {
  for (const path of ['/en/account/orders', '/en/account/orders/any-order']) {
    await page.goto(path);
    await expect(page).toHaveURL('/en/login');
  }
});

test('an order explains what is missing', async ({ page, customer }) => {
  const unpaid = await createOrder({
    userId: customer.id,
    status: 'PENDING',
    paymentMethod: 'CARD',
  });
  const reserved = await createOrder({
    userId: customer.id,
    status: 'PENDING',
    reservedUntil: '2099-01-01',
    notes: 'Ring the bell twice',
  });
  const paidWithoutStock = await createOrder({
    userId: customer.id,
    status: 'PENDING',
    paymentMethod: 'CARD',
    paidWithoutStockAt: new Date(),
    payment: {
      provider: 'STRIPE',
      providerPaymentId: `pi_${crypto.randomUUID()}`,
      amountCents: 2_120,
    },
  });
  for (const [order, message] of [
    [unpaid, /^We have not registered any payment/],
    [reserved, /^Your items are reserved until/],
    [paidWithoutStock, /^We received your payment, but an item sold out/],
  ] as const) {
    await page.goto(`/en/account/orders/${order.id}`);
    await expect(page.getByRole('main').getByText(message)).toBeVisible();
  }
});

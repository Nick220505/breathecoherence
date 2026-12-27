import type { Page } from '@playwright/test';
import { eq } from 'drizzle-orm';

import { products } from '@/features/products/schema';

import { expect, test } from '../fixtures';
import {
  CHANGED_AMOUNT_EMAIL_PREFIX,
  DECLINED_CAPTURE_EMAIL_PREFIX,
  NO_PAYMENTS_EMAIL_PREFIX,
  REJECTED_PAYPAL_EMAIL_PREFIX,
  UNREACHABLE_EMAIL_PREFIX,
} from '../services/settings';
import { seedOfLife } from '../support/catalog';
import { db, useUpRequests } from '../support/database';
import {
  ACCEPTED_CARD,
  ALREADY_PAID_CARD,
  DECLINED_CARD,
} from '../support/payment-scripts';
import { fillAddress, getAmount, goToCheckoutWith } from '../support/shopping';

type Method = 'card' | 'PayPal' | 'in person';

const methods: Method[] = ['card', 'PayPal', 'in person'];
const endpoints: Record<Method, string> = {
  card: '**/api/stripe/create-payment-intent*',
  PayPal: '**/api/paypal/create-order*',
  'in person': '**/api/orders/physical-payment*',
};
const failures: Record<Method, string | RegExp> = {
  card: /^We could not start your card payment/,
  PayPal: /^Your PayPal payment could not be processed/,
  'in person': 'We could not create your order. Please try again.',
};

const seedOfLifeTotals: Record<Method, string> = {
  card: '$23.54',
  PayPal: '$23.54',
  'in person': '$23.65',
};
const originalPriceTotals: Record<Method, string> = {
  card: '$10.70',
  PayPal: '$10.70',
  'in person': '$10.75',
};
const changedPriceTotals: Record<Method, string> = {
  card: '$21.40',
  PayPal: '$21.40',
  'in person': '$21.50',
};

const getEmail = (prefix: string) =>
  `${prefix}-${crypto.randomUUID()}@example.com`;

const chooseMethod = async (page: Page, method: Method) => {
  if (method === 'card')
    await page.getByLabel('Card number').fill(ACCEPTED_CARD);
  if (method === 'PayPal')
    await page.getByRole('radio', { name: 'PayPal' }).click();
  if (method === 'in person')
    await page.getByRole('radio', { name: 'Pay at physical location' }).click();
};

const pay = async (page: Page, method: Method) => {
  const names = {
    card: 'Pay Now',
    PayPal: 'PayPal',
    'in person': 'Place Order',
  };
  await page.getByRole('button', { name: names[method], exact: true }).click();
};

const changeProduct = async (
  id: string,
  values: Partial<typeof products.$inferInsert>,
) => {
  await db.update(products).set(values).where(eq(products.id, id));
};

test.beforeEach(({ customer }) => {
  expect(customer.role).toBe('USER');
});

for (const method of methods) {
  test(`paying ${method} can be repeated when the connection fails`, async ({
    page,
  }) => {
    await goToCheckoutWith(page, seedOfLife.id);
    await fillAddress(page);
    await chooseMethod(page, method);
    await page.route(endpoints[method], (route) => route.abort());
    await pay(page, method);
    await expect(page.getByText(failures[method])).toBeVisible();

    await page.unroute(endpoints[method]);
    await pay(page, method);
    await expect(page).toHaveURL(/checkout\/success/);
    await expect(getAmount(page, seedOfLifeTotals[method])).toBeVisible();
  });

  test(`paying ${method} needs an open session`, async ({ page }) => {
    await goToCheckoutWith(page, seedOfLife.id);
    await fillAddress(page);
    await chooseMethod(page, method);
    await expect(getAmount(page, seedOfLifeTotals[method])).toBeVisible();
    await page.context().clearCookies();
    await pay(page, method);
    await expect(
      page.getByText('Please sign in to your account to place your order.'),
    ).toBeVisible();
  });

  test(`paying ${method} has a limit for each customer`, async ({
    page,
    customer,
  }) => {
    await goToCheckoutWith(page, seedOfLife.id);
    await fillAddress(page);
    await chooseMethod(page, method);
    await expect(getAmount(page, seedOfLifeTotals[method])).toBeVisible();
    await useUpRequests('payment', customer.id);
    await pay(page, method);
    await expect(
      page.getByText(/^You tried to pay too many times/),
    ).toBeVisible();
  });

  test(`paying ${method} stops when the price changed`, async ({
    page,
    createProduct,
  }) => {
    const product = await createProduct({ priceCents: 1_000 });
    await goToCheckoutWith(page, product.id);
    await fillAddress(page);
    await chooseMethod(page, method);
    await expect(getAmount(page, originalPriceTotals[method])).toBeVisible();
    await changeProduct(product.id, { priceCents: 2_000 });
    await pay(page, method);
    await expect(
      page.getByText(/^The price of your order changed/),
    ).toBeVisible();
    await expect(getAmount(page, changedPriceTotals[method])).toBeVisible();
  });
}

test('the order goes on when its email cannot be sent', async ({ page }) => {
  for (const method of methods) {
    await goToCheckoutWith(page, seedOfLife.id);
    await fillAddress(page, getEmail(UNREACHABLE_EMAIL_PREFIX));
    await chooseMethod(page, method);
    await pay(page, method);
    await expect(
      page.getByText(/^We could not confirm that the email/),
    ).toBeVisible();
  }
});

test('Stripe and PayPal can be out of service', async ({ page }) => {
  await goToCheckoutWith(page, seedOfLife.id);
  await fillAddress(page, getEmail(NO_PAYMENTS_EMAIL_PREFIX));
  await chooseMethod(page, 'card');
  await pay(page, 'card');
  await expect(page.getByText(failures.card)).toBeVisible();
  await chooseMethod(page, 'PayPal');
  await pay(page, 'PayPal');
  await expect(page.getByText(failures.PayPal)).toBeVisible();
});

test('the new address of a declined card must be saved', async ({ page }) => {
  await goToCheckoutWith(page, seedOfLife.id);
  await fillAddress(page);
  await page.getByLabel('Card number').fill(DECLINED_CARD);
  await pay(page, 'card');
  await expect(page.getByText('Your card was declined.')).toBeVisible();

  await page.route('**/api/orders/*/shipping', (route) =>
    route.fulfill({ status: 500, json: { error: 'Unexpected error' } }),
  );
  await pay(page, 'card');
  await expect(
    page.getByText(/^We could not save your delivery details/),
  ).toBeVisible();
});

test('a card payment that was already made shows its result', async ({
  page,
}) => {
  await goToCheckoutWith(page, seedOfLife.id);
  await fillAddress(page);
  await page.getByLabel('Card number').fill(ALREADY_PAID_CARD);
  await pay(page, 'card');
  await expect(
    page.getByRole('heading', { name: 'Payment Completed!' }),
  ).toBeVisible();
});

for (const [prefix, message] of [
  [CHANGED_AMOUNT_EMAIL_PREFIX, failures.PayPal],
  [REJECTED_PAYPAL_EMAIL_PREFIX, /^Your payment was declined/],
  [DECLINED_CAPTURE_EMAIL_PREFIX, /^Your payment was declined/],
] as const) {
  test(`a PayPal payment ${prefix} is not accepted`, async ({ page }) => {
    await goToCheckoutWith(page, seedOfLife.id);
    await fillAddress(page, getEmail(prefix));
    await chooseMethod(page, 'PayPal');
    await pay(page, 'PayPal');
    await expect(page.getByText(message)).toBeVisible();
  });
}

test('PayPal charges for a unit that has just been sold', async ({
  page,
  createProduct,
}) => {
  const product = await createProduct({ stock: 1 });
  await goToCheckoutWith(page, product.id);
  await fillAddress(page);
  await chooseMethod(page, 'PayPal');
  await page.route('**/api/paypal/capture*', async (route) => {
    await changeProduct(product.id, { stock: 0 });
    await route.fallback();
  });
  await pay(page, 'PayPal');
  await expect(page.getByText(/^We received your payment, but/)).toBeVisible();
});

test('PayPal charges and the answer is lost', async ({ page }) => {
  await goToCheckoutWith(page, seedOfLife.id);
  await fillAddress(page);
  await chooseMethod(page, 'PayPal');
  await page.route('**/api/paypal/capture*', (route) => route.abort());
  await pay(page, 'PayPal');
  await expect(
    page.getByText(/^We could not confirm your order, but you may/),
  ).toBeVisible();
});

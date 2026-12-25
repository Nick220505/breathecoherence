import { expect, test, type Page } from '@playwright/test';

import { CUSTOMER_PASSWORD, customers, product } from './store';

const stripeSecretKey = process.env.STRIPE_SECRET_KEY ?? '';
const hasStripeTestKeys =
  stripeSecretKey.startsWith('sk_test_') &&
  stripeSecretKey !== 'sk_test_placeholder';

const signIn = async (page: Page, email: string) => {
  await page.goto('/en/login');
  const form = page.getByRole('main').locator('form');
  await expect(async () => {
    await form.getByLabel('Email').fill(email);
    await form.getByLabel('Password', { exact: true }).fill(CUSTOMER_PASSWORD);
    await form.getByRole('button', { name: 'Sign In' }).click();
    await expect(page).not.toHaveURL(/login/, { timeout: 10_000 });
  }).toPass();
};

const goToCheckoutWithProduct = async (page: Page) => {
  await page.goto(`/en/store/product/${product.id}`);
  await expect(page.getByRole('heading', { name: product.name })).toBeVisible();
  await expect(async () => {
    await page.getByRole('button', { name: 'Add to Cart' }).click();
    await expect(
      page.getByRole('button', { name: 'Open cart, 1 item' }),
    ).toBeVisible({ timeout: 5_000 });
  }).toPass();

  await page.goto('/en/checkout');
  await expect(page.getByText('$23.32')).toBeVisible();
};

const fillShippingAddress = async (page: Page) => {
  await page.getByLabel('Full Name *').fill('Test Customer');
  await page.getByLabel('Email *').fill('customer@example.com');
  await page.getByLabel('Address *', { exact: true }).fill('1 Test Street');
  await page.getByLabel('State *').click();
  await page.getByRole('option', { name: 'Florida' }).click();
  await page.getByLabel('City *').fill('Miami');
  await page.getByLabel('Zip Code *').fill('33101');
};

const expectOrder = async (page: Page, title: string) => {
  await expect(page.getByRole('heading', { name: title })).toBeVisible({
    timeout: 60_000,
  });
  await expect(page.getByRole('main').getByText('$23.32')).toBeVisible();
  await page.getByRole('link', { name: 'View Order' }).click();
  await expect(page.getByText(product.name).first()).toBeVisible();
};

test('a customer places an order to pay in person', async ({ page }) => {
  await signIn(page, customers.inPerson);
  await goToCheckoutWithProduct(page);
  await fillShippingAddress(page);

  await page.getByRole('radio', { name: 'Pay at physical location' }).click();
  await page.getByRole('button', { name: 'Place Order' }).click();

  await expectOrder(page, 'Order Confirmed!');
});

test('a customer pays with a card', async ({ page }) => {
  test.skip(!hasStripeTestKeys, 'It needs the test keys of Stripe');

  await signIn(page, customers.card);
  await goToCheckoutWithProduct(page);
  await fillShippingAddress(page);

  const cardForm = page
    .frameLocator('iframe[title="Secure payment input frame"]')
    .first();
  const cardNumber = cardForm.getByRole('textbox', { name: 'Card number' });
  const cardOption = cardForm.getByRole('button', { name: /^Card/ });
  await expect(cardNumber.or(cardOption).first()).toBeVisible({
    timeout: 30_000,
  });
  if (!(await cardNumber.isVisible())) await cardOption.click();
  await cardNumber.fill('4242424242424242');
  await cardForm.getByRole('textbox', { name: /^Expiration/ }).fill('1234');
  await cardForm.getByRole('textbox', { name: /^Security code/ }).fill('123');
  const zipCode = cardForm.getByRole('textbox', { name: /^ZIP/ });
  if (await zipCode.isVisible()) await zipCode.fill('33101');
  await page.getByRole('button', { name: 'Pay Now' }).press('Enter');

  await expectOrder(page, 'Payment Completed!');
});

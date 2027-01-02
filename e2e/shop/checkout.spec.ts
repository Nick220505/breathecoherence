import { expect, test } from '../fixtures';
import { TAX_OUTAGE_ZIP_CODE, UNKNOWN_ZIP_CODE } from '../services/settings';
import { seedOfLife } from '../support/catalog';
import { createOrder, createUser, getOrdersOf } from '../support/database';
import { ACCEPTED_CARD, DECLINED_CARD } from '../support/payment-scripts';
import { waitForEmail } from '../support/services';
import {
  addToCart,
  address,
  chooseState,
  fillAddress,
  getAmount,
  goToCheckoutWith,
} from '../support/shopping';

test('a customer reserves an order and pays in person', async ({
  page,
  customer,
}) => {
  await goToCheckoutWith(page, seedOfLife.id);
  await fillAddress(page, address.email, 'Texas');
  await page.getByLabel('Order Notes').fill('Ring the bell');
  await page.getByRole('radio', { name: 'Pay at physical location' }).click();
  await expect(getAmount(page, '$23.65')).toBeVisible();
  await page.getByRole('button', { name: 'Place Order' }).click();

  await expect(
    page.getByRole('heading', { name: 'Order Confirmed!' }),
  ).toBeVisible();
  await expect(page.getByText('reserved for 7 days')).toBeVisible();
  await expect(getAmount(page, '$1.65')).toBeVisible();
  await waitForEmail(address.email, /Order Confirmation/);

  await page.getByRole('link', { name: 'View Order' }).click();
  await expect(
    page.getByRole('heading', { name: 'Order Details' }),
  ).toBeVisible();
  await expect(page.getByText('Ring the bell')).toBeVisible();
  await expect(page.getByText('Pending')).toBeVisible();
  expect(customer.role).toBe('USER');
});

test('a customer pays with a card', async ({ page, customer }) => {
  await goToCheckoutWith(page, seedOfLife.id);
  await fillAddress(page);
  await page.getByLabel('Card number').fill(ACCEPTED_CARD);
  await page.getByRole('button', { name: 'Pay Now' }).click();

  await expect(
    page.getByRole('heading', { name: 'Payment Completed!' }),
  ).toBeVisible();
  await expect(getAmount(page, '$23.54')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Open cart' })).toBeVisible();

  await page.getByRole('link', { name: 'View All Orders' }).click();
  await expect(page.getByText('Paid', { exact: true })).toBeVisible();
  expect(customer.role).toBe('USER');
});

test('an order shipped outside Florida has no tax', async ({
  page,
  customer,
}) => {
  expect(customer.role).toBe('USER');
  await goToCheckoutWith(page, seedOfLife.id);
  await expect(page.getByText('Calculated with your address')).toBeVisible();
  await expect(page.getByText('Total before tax')).toBeVisible();

  await fillAddress(page, address.email, 'Texas');
  await expect(getAmount(page, '$0.00')).toBeVisible();
  await page.getByLabel('Card number').fill(ACCEPTED_CARD);
  await page.getByRole('button', { name: 'Pay Now' }).click();

  await expect(
    page.getByRole('heading', { name: 'Payment Completed!' }),
  ).toBeVisible();
  await expect(getAmount(page, '$0.00')).toBeVisible();
  await page.getByRole('link', { name: 'View Order' }).click();
  await expect(
    page.getByRole('heading', { name: 'Order Details' }),
  ).toBeVisible();
  await expect(getAmount(page, '$0.00')).toBeVisible();
});

test('moving to Florida after a declined card adds the tax', async ({
  page,
  customer,
}) => {
  await goToCheckoutWith(page, seedOfLife.id);
  await fillAddress(page, address.email, 'Texas');
  await page.getByLabel('Card number').fill(DECLINED_CARD);
  await page.getByRole('button', { name: 'Pay Now' }).click();
  await expect(page.getByText('Your card was declined.')).toBeVisible();

  const [untaxedOrder] = await getOrdersOf(customer.id);
  const response = await page.request.put(
    `/api/orders/${untaxedOrder.id}/shipping`,
    {
      data: {
        name: address.name,
        email: address.email,
        address: address.street,
        city: address.city,
        state: 'FL',
        postalCode: address.zipCode,
      },
    },
  );
  expect(response.status()).toBe(409);

  await chooseState(page, 'Florida');
  await expect(getAmount(page, '$23.54')).toBeVisible();
  await page.getByLabel('Card number').fill(ACCEPTED_CARD);
  await page.getByRole('button', { name: 'Pay Now' }).click();
  await expect(
    page.getByRole('heading', { name: 'Payment Completed!' }),
  ).toBeVisible();
  await expect(getAmount(page, '$1.54')).toBeVisible();
});

test('each county of Florida has its own tax', async ({ page, customer }) => {
  await goToCheckoutWith(page, seedOfLife.id);
  await fillAddress(page);
  await expect(getAmount(page, '$1.54')).toBeVisible();

  await page.getByLabel('Zip Code *').fill('34450');
  await expect(getAmount(page, '$1.32')).toBeVisible();

  await page.getByLabel('Zip Code *').fill('33602');
  await expect(getAmount(page, '$1.65')).toBeVisible();
  await page.getByLabel('Card number').fill(ACCEPTED_CARD);
  await page.getByRole('button', { name: 'Pay Now' }).click();
  await expect(
    page.getByRole('heading', { name: 'Payment Completed!' }),
  ).toBeVisible();
  await expect(getAmount(page, '$23.65')).toBeVisible();

  const [order] = await getOrdersOf(customer.id);
  expect(order).toMatchObject({
    totalCents: 2_365,
    stateTaxCents: 132,
    countyTaxCents: 33,
    taxCounty: 'Hillsborough',
  });
});

test('nobody pays until the tax is known', async ({ page, customer }) => {
  expect(customer.role).toBe('USER');
  await goToCheckoutWith(page, seedOfLife.id);
  await fillAddress(page);
  await page.getByLabel('Zip Code *').fill(UNKNOWN_ZIP_CODE);
  await expect(page.getByText(/^We could not find this address/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Pay Now' })).toBeDisabled();

  await page.getByLabel('Zip Code *').fill(TAX_OUTAGE_ZIP_CODE);
  await expect(
    page.getByText(/^We could not calculate the sales tax/),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(
    page.getByText(/^We could not calculate the sales tax/),
  ).toBeVisible();

  await page.getByLabel('Zip Code *').fill(address.zipCode);
  await expect(getAmount(page, '$23.54')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Pay Now' })).toBeEnabled();
});

test('a declined card can be replaced', async ({ page, customer }) => {
  expect(customer.role).toBe('USER');
  await goToCheckoutWith(page, seedOfLife.id);
  await fillAddress(page);
  await page.getByRole('button', { name: 'Pay Now' }).click();
  await expect(page.getByText('Your card number is incomplete.')).toBeVisible();

  await page.getByLabel('Card number').fill(DECLINED_CARD);
  await page.getByRole('button', { name: 'Pay Now' }).click();
  await expect(page.getByText('Your card was declined.')).toBeVisible();

  await page.getByLabel('City *').fill('Orlando');
  await page.getByLabel('Card number').fill(ACCEPTED_CARD);
  await page.getByRole('button', { name: 'Pay Now' }).click();
  await expect(
    page.getByRole('heading', { name: 'Payment Completed!' }),
  ).toBeVisible();
});

test('a customer pays with PayPal', async ({ page, customer }) => {
  expect(customer.role).toBe('USER');
  await goToCheckoutWith(page, seedOfLife.id);
  await page.getByRole('radio', { name: 'PayPal' }).click();
  await expect(
    page.getByText('Please complete the form to proceed with payment'),
  ).toBeVisible();
  await fillAddress(page);
  await page.getByRole('button', { name: 'PayPal', exact: true }).click();

  await expect(
    page.getByRole('heading', { name: 'Payment Completed!' }),
  ).toBeVisible();
  await waitForEmail(address.email, /Order Confirmation/);
});

test('the form explains what is missing', async ({ page, customer }) => {
  expect(customer.role).toBe('USER');
  await goToCheckoutWith(page, seedOfLife.id);
  await page.getByLabel('Email *').fill('not-an-email');
  await page.getByLabel('Zip Code *').fill('1');
  await page.getByRole('radio', { name: 'Pay at physical location' }).click();
  await page.getByRole('button', { name: 'Place Order' }).click();

  await expect(
    page.getByText('Name must be at least 2 characters'),
  ).toBeVisible();
  await expect(page.getByText('Invalid email address')).toBeVisible();
  await expect(page.getByText(/^Invalid ZIP code/)).toBeVisible();
  await expect(page).toHaveURL('/en/checkout');
});

test('a visitor signs in before paying and keeps the cart', async ({
  page,
}) => {
  await goToCheckoutWith(page, seedOfLife.id);
  await expect(page.getByText('Sign in to buy')).toBeVisible();
  await fillAddress(page);
  await page.getByRole('radio', { name: 'Pay at physical location' }).click();
  await page.getByRole('button', { name: 'Place Order' }).click();
  await expect(
    page.getByText('Please sign in to your account to place your order.'),
  ).toBeVisible();

  await page.getByRole('main').getByRole('link', { name: 'Sign In' }).click();
  await expect(page).toHaveURL(/\/en\/login/);
  await expect(
    page.getByRole('button', { name: 'Open cart, 1 item' }),
  ).toBeVisible();
});

test('a customer with three open reservations cannot make another', async ({
  page,
  customer,
}) => {
  for (let index = 0; index < 3; index += 1)
    await createOrder({
      userId: customer.id,
      status: 'PENDING',
      reservedUntil: '2099-01-01',
    });
  await goToCheckoutWith(page, seedOfLife.id);
  await fillAddress(page);
  await page.getByRole('radio', { name: 'Pay at physical location' }).click();
  await page.getByRole('button', { name: 'Place Order' }).click();
  await expect(
    page.getByText(/You already have 3 orders waiting for payment/),
  ).toBeVisible();
});

test('the last unit is sold only once', async ({
  page,
  customer,
  openWindow,
  createProduct,
  signIn,
}) => {
  const product = await createProduct({ stock: 1 });
  const otherCustomer = await createUser({ name: 'Oscar Other' });
  const otherPage = await openWindow();
  await signIn(otherPage, otherCustomer);

  for (const window of [page, otherPage]) {
    await goToCheckoutWith(window, product.id);
    await fillAddress(window);
    await window
      .getByRole('radio', { name: 'Pay at physical location' })
      .click();
  }
  await page.getByRole('button', { name: 'Place Order' }).click();
  await expect(
    page.getByRole('heading', { name: 'Order Confirmed!' }),
  ).toBeVisible();
  await otherPage.getByRole('button', { name: 'Place Order' }).click();
  await expect(
    otherPage.getByText(/not enough stock|cart changed|Cart is Empty/i).first(),
  ).toBeVisible();
  expect(customer.id).not.toBe(otherCustomer.id);
});

test('an empty cart leads back to the store', async ({ page }) => {
  await page.goto('/en/checkout');
  await expect(page.getByText('Your Cart is Empty')).toBeVisible();
  await page.getByRole('link', { name: 'Continue Shopping' }).click();
  await expect(page).toHaveURL('/en/store');
});

test('the result page asks to check an order that it cannot find', async ({
  page,
}) => {
  await page.goto('/en/checkout/success');
  await expect(page.getByText('No order details found.')).toBeVisible();
});

test('buying from the cart panel opens the checkout', async ({ page }) => {
  await addToCart(page, seedOfLife.id);
  await page.getByRole('button', { name: 'Open cart, 1 item' }).click();
  await page.getByRole('button', { name: 'Checkout' }).click();
  await expect(page).toHaveURL('/en/checkout');
});

import { expect, type Locator, type Page } from '@playwright/test';

export const address = {
  name: 'Carla Customer',
  email: 'delivery@example.com',
  street: '1 Test Street',
  state: 'Florida',
  city: 'Miami',
  zipCode: '33101',
};

export async function addToCart(page: Page, productId: string): Promise<void> {
  await page.goto(`/en/store/product/${productId}`);
  await page.getByRole('button', { name: 'Add to Cart' }).click();
  await expect(
    page.getByRole('button', { name: /^Open cart, \d+ items?$/ }),
  ).toBeVisible();
}

export async function chooseState(page: Page, state: string): Promise<void> {
  await page.getByLabel('State *').click();
  await page.getByRole('option', { name: state }).click();
}

export async function fillAddress(
  page: Page,
  email = address.email,
  state = address.state,
): Promise<void> {
  await page.getByLabel('Full Name *').fill(address.name);
  await page.getByLabel('Email *').fill(email);
  await page.getByLabel('Address *', { exact: true }).fill(address.street);
  await chooseState(page, state);
  await page.getByLabel('City *').fill(address.city);
  await page.getByLabel('Zip Code *').fill(address.zipCode);
}

export async function goToCheckoutWith(
  page: Page,
  productId: string,
): Promise<void> {
  await addToCart(page, productId);
  await page.goto('/en/checkout');
  await expect(
    page.getByRole('heading', { name: 'Payment Method' }),
  ).toBeVisible();
}

/** The amounts of the open order summary: a phone also shows the total above it. */
export function getAmount(page: Page, amount: string): Locator {
  return page.getByRole('definition').filter({ hasText: amount });
}

import type { Page } from '@playwright/test';
import { eq } from 'drizzle-orm';

import { CART_STORAGE_KEY } from '@/features/products/constants';
import { type Product, products } from '@/features/products/schema';

import { expect, test } from '../fixtures';
import { catalog, essences, seedOfLife } from '../support/catalog';
import { db } from '../support/database';
import { addToCart, fillAddress } from '../support/shopping';

const essenceValues = {
  categoryId: catalog.flowerEssences.id,
  priceCents: 1_500,
};

const addBlend = async (page: Page, names: string[]) => {
  await page.goto('/en/store/custom-blend');
  await page.getByRole('combobox', { name: 'Choose Your Base' }).click();
  await page.getByRole('option', { name: 'Water' }).click();
  for (const [index, name] of names.entries()) {
    await page.getByRole('combobox', { name: `Essence ${index + 1}` }).click();
    await page.getByRole('option', { name, exact: true }).click();
    await expect(page.getByRole('listbox')).toBeHidden();
  }
  await page.getByRole('button', { name: 'Add Custom Blend to Cart' }).click();
};

test('a customer orders a blend and an essence', async ({ page, customer }) => {
  await addBlend(page, [essences[2].name, essences[3].name]);
  await page.goto(`/en/store/product/${essences[0].id}`);
  await page.getByRole('combobox', { name: 'Base' }).click();
  await page.getByRole('option', { name: 'Brandy' }).click();
  await page.getByRole('button', { name: 'Add to Cart' }).click();
  await expect(
    page.getByRole('button', { name: 'Open cart, 2 items' }),
  ).toBeVisible();

  await page.goto('/en/checkout');
  await fillAddress(page);
  await page.getByRole('radio', { name: 'Pay at physical location' }).click();
  await page.getByRole('button', { name: 'Place Order' }).click();
  await page.getByRole('link', { name: 'View Order' }).click();
  await expect(page.getByText(/Beech, Centaury/).first()).toBeVisible();
  await expect(page.getByText('Base: Brandy').first()).toBeVisible();
  expect(customer.role).toBe('USER');
});

test('a blend leaves the cart when one of its essences does', async ({
  page,
  createProduct,
}) => {
  const removed = await createProduct(essenceValues);
  const reduced = await createProduct(essenceValues);
  const isChanged = (product: Product) => eq(products.id, product.id);
  await addBlend(page, [removed.name, essences[4].name]);
  await addBlend(page, [reduced.name, essences[5].name]);
  await db.update(products).set({ isActive: false }).where(isChanged(removed));
  await db.update(products).set({ stock: 0 }).where(isChanged(reduced));
  await page.goto('/en/checkout');
  const main = page.getByRole('main');
  await expect(main.getByText(/^We removed/)).toHaveCount(2);
  await expect(main.getByText('Your cart is empty')).toBeVisible();
});

test('an old cart is repaired', async ({ page }) => {
  await page.goto(`/en/store/product/${essences[0].id}`);
  await page.getByRole('combobox', { name: 'Base' }).click();
  await page.getByRole('option', { name: 'Brandy' }).click();
  await page.getByRole('button', { name: 'Add to Cart' }).click();
  await expect(
    page.getByRole('button', { name: 'Open cart, 1 item' }),
  ).toBeVisible();

  await page.evaluate((key) => {
    const cart = localStorage.getItem(key) ?? '';
    localStorage.setItem(
      key,
      cart.replace('"base":"brandy",', '').replace(',"base":"brandy"', ''),
    );
  }, CART_STORAGE_KEY);
  await page.goto('/en/checkout');
  await expect(
    page.getByRole('main').getByText(/because it has no base/),
  ).toBeVisible();

  await page.evaluate((key) => {
    localStorage.setItem(key, 'this is not a cart');
  }, CART_STORAGE_KEY);
  await page.goto('/en');
  await expect(
    page.getByRole('button', { name: 'Open cart', exact: true }),
  ).toBeVisible();
});

test('the cart is the same in two windows', async ({ page }) => {
  await page.goto('/en');
  const otherPage = await page.context().newPage();
  await otherPage.goto(`/en/store/product/${seedOfLife.id}`);
  await expect(async () => {
    await otherPage.getByRole('button', { name: 'Add to Cart' }).click();
    await expect(
      page.getByRole('button', { name: /^Open cart, \d+ items?$/ }),
    ).toBeVisible({ timeout: 1_000 });
  }).toPass();
});

test('the cart keeps its products without a connection', async ({ page }) => {
  await addToCart(page, seedOfLife.id);
  await page.route('**/api/products/*', (route) => route.abort());
  await page.goto('/en');
  await page.getByRole('button', { name: 'Open cart, 1 item' }).click();
  await expect(
    page.getByRole('dialog').getByText(seedOfLife.name).first(),
  ).toBeVisible();
});

import { eq } from 'drizzle-orm';

import { products } from '@/features/products/schema';

import { expect, test } from '../fixtures';
import { essences, seedOfLife, soldOutEssence } from '../support/catalog';
import { db } from '../support/database';
import { addToCart } from '../support/shopping';

test('a visitor changes the units of the cart and empties it', async ({
  page,
}) => {
  await addToCart(page, seedOfLife.id);
  await page.getByRole('button', { name: 'Open cart, 1 item' }).click();
  const cart = page.getByRole('dialog', { name: 'Your Cart' });

  await cart
    .getByRole('button', { name: `Increase quantity of ${seedOfLife.name}` })
    .click();
  await expect(cart.getByText('$44.00').first()).toBeVisible();

  await cart
    .getByRole('button', { name: `Decrease quantity of ${seedOfLife.name}` })
    .click();
  await expect(cart.getByText('$22.00').first()).toBeVisible();

  await cart.getByRole('button', { name: `Remove ${seedOfLife.name}` }).click();
  await expect(cart.getByText('Your cart is empty')).toBeVisible();
  await cart.getByRole('button', { name: 'Browse Products' }).click();
  await expect(page).toHaveURL('/en/store');
});

test('the cart is still there after closing the page', async ({ page }) => {
  await addToCart(page, seedOfLife.id);
  await page.goto('/en');
  await expect(
    page.getByRole('button', { name: 'Open cart, 1 item' }),
  ).toBeVisible();
});

test('a visitor cannot add more units than the store has', async ({
  page,
  createProduct,
}) => {
  const product = await createProduct({ stock: 1 });
  await addToCart(page, product.id);
  await expect(
    page.getByRole('main').getByRole('button', {
      name: 'Maximum quantity reached',
    }),
  ).toBeDisabled();
});

test('a sold out product cannot be bought', async ({ page, createProduct }) => {
  const product = await createProduct({ stock: 0 });
  await page.goto(`/en/store/product/${product.id}`);
  await expect(
    page.getByRole('main').getByRole('button', { name: 'Out of stock' }),
  ).toBeDisabled();
});

test('an essence needs a base before it goes to the cart', async ({ page }) => {
  await page.goto(`/en/store/product/${essences[0].id}`);
  await page.getByRole('combobox', { name: 'Base' }).click();
  await page.getByRole('option', { name: 'Water' }).click();
  await page.getByRole('button', { name: 'Add to Cart' }).click();

  await page.getByRole('button', { name: 'Open cart, 1 item' }).click();
  await expect(
    page
      .getByRole('dialog')
      .getByRole('heading', { name: 'Agrimony Base: Water' }),
  ).toBeVisible();
});

test('a visitor creates a custom blend', async ({ page }) => {
  await page.goto('/en/store/custom-blend');
  const add = page.getByRole('button', { name: 'Add Custom Blend to Cart' });
  await expect(add).toBeDisabled();

  await page.getByRole('combobox', { name: 'Choose Your Base' }).click();
  await page.getByRole('option', { name: 'Brandy' }).click();
  await page.getByRole('combobox', { name: 'Essence 1' }).click();
  await expect(
    page.getByRole('option', { name: `${soldOutEssence.name} (Out of stock)` }),
  ).toBeDisabled();
  await page.getByRole('option', { name: 'Agrimony' }).click();
  await expect(page.getByRole('listbox')).toBeHidden();
  await page.getByRole('combobox', { name: 'Essence 2' }).click();
  await page.getByRole('option', { name: 'Aspen' }).click();
  await add.click();

  await page.getByRole('button', { name: 'Open cart, 1 item' }).click();
  await expect(
    page.getByRole('dialog').getByText(/Custom Blend \(Agrimony, Aspen\)/),
  ).toBeVisible();
});

test('the cart explains what changed since the last visit', async ({
  page,
  createProduct,
}) => {
  const reduced = await createProduct({ stock: 5 });
  const repriced = await createProduct({ priceCents: 1_000 });
  const removed = await createProduct();
  for (const { id } of [reduced, repriced, removed]) await addToCart(page, id);
  await page.getByRole('button', { name: 'Open cart, 3 items' }).click();
  await page
    .getByRole('button', { name: `Increase quantity of ${reduced.name}` })
    .click();

  await db
    .update(products)
    .set({ stock: 1 })
    .where(eq(products.id, reduced.id));
  await db
    .update(products)
    .set({ priceCents: 1_500 })
    .where(eq(products.id, repriced.id));
  await db
    .update(products)
    .set({ isActive: false })
    .where(eq(products.id, removed.id));
  await page.goto('/en/checkout');

  const notice = page.getByRole('main');
  await expect(notice.getByText('Your cart changed')).toBeVisible();
  await expect(notice.getByText(/Only 1 of .* is available now/)).toBeVisible();
  await expect(notice.getByText(/is now \$15\.00/)).toBeVisible();
  await expect(notice.getByText(/^We removed/)).toBeVisible();
  await notice.getByRole('button', { name: 'Got it' }).click();
  await expect(notice.getByText('Your cart changed')).toBeHidden();
});

import type { Page } from '@playwright/test';

import { expect, test } from '../fixtures';
import { createOrder } from '../support/database';
import { getSessionFile } from '../support/users';

test.use({ storageState: getSessionFile('admin') });

const getRow = (page: Page, name: string) =>
  page.getByRole('row').filter({ hasText: name });

/** The smallest PNG image: one transparent pixel. */
const photo = {
  name: 'figure.png',
  mimeType: 'image/png',
  buffer: Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
    'base64',
  ),
};

test('an administrator creates, changes and deletes a product', async ({
  page,
}) => {
  const name = `Merkaba ${crypto.randomUUID()}`;
  await page.goto('/en/dashboard/products');
  await page.getByRole('button', { name: 'Add Product' }).click();
  const form = page.getByRole('dialog');
  await form.getByRole('button', { name: 'Create' }).click();
  await expect(
    form.getByText('Name must be between 3 and 255 characters'),
  ).toBeVisible();
  await expect(form.getByText('Please select a category')).toBeVisible();

  await form.getByLabel('Product Name').fill(name);
  await form.getByLabel('Description').fill('A figure with eight points');
  await form.getByLabel('Category').click();
  await page.getByRole('option', { name: 'Sacred Geometry' }).click();
  await form.getByLabel('Price').fill('12.50');
  await form.getByLabel('Stock', { exact: true }).fill('7');
  await form.getByLabel('Minimum stock').fill('2');
  await form
    .getByLabel('Product Image')
    .last()
    .setInputFiles({
      name: 'notes.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('not a photo'),
    });
  await expect(form.getByText(/^This format is not allowed/)).toBeVisible();
  await form.getByLabel('Product Image').last().setInputFiles(photo);
  await expect(form.getByRole('img', { name: 'Image preview' })).toBeVisible();
  await form.getByRole('button', { name: 'Create' }).click();
  await expect(page.getByText('Product Created')).toBeVisible();
  await expect(getRow(page, name).getByText('$12.50')).toBeVisible();

  await getRow(page, name)
    .getByRole('button', { name: 'Edit product' })
    .click();
  await form.getByLabel('Price').fill('15');
  await form.getByRole('button', { name: 'Remove Image' }).click();
  await form.getByRole('button', { name: 'Save Changes' }).click();
  await expect(page.getByText('Product Updated')).toBeVisible();
  await expect(getRow(page, name).getByText('$15.00')).toBeVisible();

  await getRow(page, name)
    .getByRole('button', { name: 'Delete product' })
    .click();
  await page
    .getByRole('alertdialog')
    .or(page.getByRole('dialog'))
    .getByRole('button', { name: 'Delete' })
    .click();
  await expect(page.getByText('Product Deleted')).toBeVisible();
  await expect(getRow(page, name)).toHaveCount(0);
});

test('a deactivated product leaves the store and comes back', async ({
  page,
  createProduct,
  openWindow,
}) => {
  const product = await createProduct();
  const visitor = await openWindow();
  await page.goto('/en/dashboard/products');
  await getRow(page, product.name)
    .getByRole('button', { name: 'Deactivate product' })
    .click();
  await page.getByRole('button', { name: 'Deactivate', exact: true }).click();
  await expect(page.getByText('Product Deactivated')).toBeVisible();
  await expect(async () => {
    await visitor.goto(`/en/store/product/${product.id}`);
    await expect(visitor.getByText('Product Not Found')).toBeVisible({
      timeout: 1_000,
    });
  }).toPass();

  await getRow(page, product.name)
    .getByRole('button', { name: 'Activate product' })
    .click();
  await page.getByRole('button', { name: 'Activate', exact: true }).click();
  await expect(page.getByText('Product Activated')).toBeVisible();
  await expect(async () => {
    await visitor.goto(`/en/store/product/${product.id}`);
    await expect(
      visitor.getByRole('heading', { name: product.name }),
    ).toBeVisible({ timeout: 1_000 });
  }).toPass();
});

test('the form explains why a product cannot be saved or deleted', async ({
  page,
  createProduct,
}) => {
  const first = await createProduct();
  const second = await createProduct();
  await createOrder({ userId: 'admin', items: [{ productId: second.id }] });
  await page.goto('/en/dashboard/products');
  await page.getByRole('button', { name: 'Sort by stock' }).click();
  await getRow(page, second.name)
    .getByRole('button', { name: 'Edit product' })
    .click();
  await page.getByLabel('Product Name').fill(first.name);
  await page.getByRole('button', { name: 'Save Changes' }).click();
  await expect(
    page.getByText('A product with this name already exists.'),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).click();

  await getRow(page, second.name)
    .getByRole('button', { name: 'Delete product' })
    .click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(
    page.getByText(/^This product has orders and cannot be deleted/),
  ).toBeVisible();
});

test('the staff resolves a low stock notice', async ({
  page,
  createProduct,
}) => {
  const product = await createProduct({ stock: 1, minStock: 3 });
  await page.goto('/en/dashboard');
  await page.getByRole('button', { name: 'Open notifications' }).click();
  const notice = page.getByRole('article').filter({ hasText: product.name });
  await notice
    .getByRole('button', { name: 'Mark inventory alert as resolved' })
    .click();
  await expect(notice).toHaveCount(0);
});

import type { Page } from '@playwright/test';

import { expect, test } from '../fixtures';
import { catalog } from '../support/catalog';
import { getSessionFile } from '../support/users';

test.use({ storageState: getSessionFile('admin') });

const getRow = (page: Page, name: string) =>
  page.getByRole('row').filter({ hasText: name });

test('an administrator creates, changes and deletes a category', async ({
  page,
}) => {
  const name = `Crystals ${crypto.randomUUID().slice(0, 4)}`;
  await page.goto('/en/dashboard/categories');
  await page.getByRole('button', { name: 'Add Category' }).click();
  await page.getByRole('button', { name: 'Create' }).click();
  await expect(
    page.getByText('Description must be at least 10 characters'),
  ).toBeVisible();
  await page.getByLabel('Category Name').fill(name);
  await page.getByLabel('Description').fill('Stones for every room');
  await page.getByRole('button', { name: 'Create' }).click();
  await expect(page.getByText('Category Created')).toBeVisible();

  await getRow(page, name)
    .getByRole('button', { name: 'Edit category' })
    .click();
  await page.getByLabel('Description').fill('Stones for every garden');
  await page.getByRole('button', { name: 'Save Changes' }).click();
  await expect(page.getByText('Category Updated')).toBeVisible();
  await expect(getRow(page, name).getByText(/every garden/)).toBeVisible();

  await getRow(page, name)
    .getByRole('button', { name: 'Delete category' })
    .click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByText('Category Deleted')).toBeVisible();
  await expect(getRow(page, name)).toHaveCount(0);
});

test('a category with products or a repeated name is protected', async ({
  page,
}) => {
  await page.goto('/en/dashboard/categories');
  await getRow(page, catalog.sacredGeometry.name)
    .getByRole('button', { name: 'Delete category' })
    .click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(
    page.getByText('This category has products and cannot be deleted.'),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).click();

  await page.getByRole('button', { name: 'Add Category' }).click();
  await page.getByLabel('Category Name').fill(catalog.sacredGeometry.name);
  await page.getByLabel('Description').fill('The same name again');
  await page.getByRole('button', { name: 'Create' }).click();
  await expect(
    page.getByText('A category with this name already exists.'),
  ).toBeVisible();
});

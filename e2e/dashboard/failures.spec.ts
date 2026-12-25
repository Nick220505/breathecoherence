import { expect, test } from '../fixtures';
import { createOrder, createUser } from '../support/database';
import { disconnect } from '../support/network';
import { getSessionFile } from '../support/users';

test.use({ storageState: getSessionFile('admin') });

test('the product forms explain that the server did not answer', async ({
  page,
  createProduct,
}) => {
  const product = await createProduct();
  await disconnect(page, '/api/products/*');
  await page.goto('/en/dashboard/products');
  const row = page.getByRole('row').filter({ hasText: product.name });
  await row.getByRole('button', { name: 'Edit product' }).click();
  await page.getByRole('button', { name: 'Save Changes' }).click();
  await expect(
    page.getByText('Failed to update product. Please try again.'),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).click();

  await row.getByRole('button', { name: 'Deactivate product' }).click();
  await page.getByRole('button', { name: 'Deactivate', exact: true }).click();
  await expect(
    page.getByText('Failed to change the product status. Please try again.'),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).click();

  await row.getByRole('button', { name: 'Delete product' }).click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(
    page.getByText('Failed to delete product. Please try again.'),
  ).toBeVisible();
});

test('the order screens explain that the server did not answer', async ({
  page,
}) => {
  const customer = await createUser({ name: 'Rita Reserved' });
  const order = await createOrder({ userId: customer.id });
  await page.route(`**/api/orders/${order.id}*`, (route) => route.abort());
  await page.goto('/en/dashboard/orders');
  const row = page
    .getByRole('row')
    .filter({ hasText: `#${order.id.slice(0, 8)}` });
  await row.getByRole('button', { name: 'View order details' }).click();
  await expect(
    page.getByText('Failed to load the order details. Please try again.'),
  ).toBeVisible();
  await page.keyboard.press('Escape');

  await row.getByRole('button', { name: 'Update order status' }).click();
  await page.getByRole('dialog').getByRole('combobox').click();
  await page.getByRole('option', { name: 'Shipped' }).click();
  await page.getByRole('button', { name: 'Update Status' }).click();
  await expect(
    page.getByText('Failed to update order status. Please try again.'),
  ).toBeVisible();
});

test('the user forms explain that the server did not answer', async ({
  page,
}) => {
  const user = await createUser({ name: 'Uma User' });
  await disconnect(page, '/api/auth/admin/*');
  await page.goto('/en/dashboard/users');
  await page.getByRole('button', { name: 'Add User' }).click();
  const form = page.getByRole('dialog');
  await form.getByRole('button', { name: 'Create' }).click();
  await expect(
    form.getByText('Name must be at least 1 character'),
  ).toBeVisible();
  await form.getByLabel('User Name').fill('Nobody');
  await form.getByLabel('Email').fill('nobody@example.com');
  await form.getByLabel('Password').fill('a-password-for-tests');
  await form.getByRole('button', { name: 'Create' }).click();
  await expect(
    form.getByText('Failed to create user. Please try again.'),
  ).toBeVisible();
  await form.getByRole('button', { name: 'Cancel' }).click();

  const row = page.getByRole('row').filter({ hasText: user.email });
  await row.getByRole('button', { name: 'Edit user' }).click();
  await form.getByLabel('User Name').fill('');
  await form.getByRole('button', { name: 'Save Changes' }).click();
  await expect(
    form.getByText('Name must be at least 1 character'),
  ).toBeVisible();
  await form.getByLabel('User Name').fill('Somebody');
  await form.getByRole('button', { name: 'Save Changes' }).click();
  await expect(
    form.getByText('Failed to update user. Please try again.'),
  ).toBeVisible();
  await form.getByRole('button', { name: 'Cancel' }).click();

  await row.getByRole('button', { name: 'Delete user' }).click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(
    page.getByText('Failed to delete user. Please try again.'),
  ).toBeVisible();
});

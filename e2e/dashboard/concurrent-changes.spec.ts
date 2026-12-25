import type { Page } from '@playwright/test';
import { eq } from 'drizzle-orm';

import { orderItems } from '@/features/orders/schema';
import { products } from '@/features/products/schema';

import { expect, test } from '../fixtures';
import { REJECTED_REFUND_MARK, SITE_URL } from '../services/settings';
import { catalog } from '../support/catalog';
import { createOrder, createUser, db } from '../support/database';
import { disconnect } from '../support/network';
import { getSessionFile } from '../support/users';

test.use({ storageState: getSessionFile('admin') });

const getRow = (page: Page, name: string) =>
  page.getByRole('row').filter({ hasText: name });

test('the stock that changed while editing is not lost', async ({
  page,
  createProduct,
}) => {
  const product = await createProduct();
  await page.goto('/en/dashboard/products');
  await getRow(page, product.name)
    .getByRole('button', { name: 'Edit product' })
    .click();
  await db
    .update(products)
    .set({ stock: 4 })
    .where(eq(products.id, product.id));
  await page.getByLabel('Stock', { exact: true }).fill('20');
  await page.getByRole('button', { name: 'Save Changes' }).click();
  await expect(
    page.getByText(/^The stock changed while you were editing/),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).click();

  await expect(
    getRow(page, product.name).getByText('In stock (4)'),
  ).toBeVisible();
  await getRow(page, product.name)
    .getByRole('button', { name: 'Edit product' })
    .click();
  await expect(page.getByLabel('Stock', { exact: true })).toHaveValue('4');
  await page.getByLabel('Stock', { exact: true }).fill('20');
  await page.getByRole('button', { name: 'Save Changes' }).click();
  await expect(page.getByText('Product Updated')).toBeVisible();
});

test('a product deleted in another window cannot be changed', async ({
  page,
  createProduct,
}) => {
  const product = await createProduct();
  await page.goto('/en/dashboard/products');
  const row = getRow(page, product.name);
  await row.getByRole('button', { name: 'Edit product' }).click();
  await db.delete(products).where(eq(products.id, product.id));
  await page.getByLabel('Price').fill('30');
  await page.getByRole('button', { name: 'Save Changes' }).click();
  await expect(
    page.getByText('Product not found. It may have been deleted.'),
  ).toBeVisible();
});

test('the status of a deleted product cannot be changed', async ({
  page,
  createProduct,
}) => {
  const product = await createProduct();
  await page.goto('/en/dashboard/products');
  await getRow(page, product.name)
    .getByRole('button', { name: 'Deactivate product' })
    .click();
  await db.delete(products).where(eq(products.id, product.id));
  await page.getByRole('button', { name: 'Deactivate', exact: true }).click();
  await expect(
    page.getByText('Product not found. It may have been deleted.'),
  ).toBeVisible();
});

test('a category keeps its name when it is repeated or did not change', async ({
  page,
}) => {
  const name = `Stones ${crypto.randomUUID().slice(0, 4)}`;
  const response = await page.request.post('/api/categories', {
    headers: { Origin: SITE_URL },
    data: { name, description: 'Stones for every room' },
  });
  await expect(response).toBeOK();
  await page.goto('/en/dashboard/categories');
  const openForm = () =>
    getRow(page, name).getByRole('button', { name: 'Edit category' }).click();
  await openForm();
  await page.getByRole('button', { name: 'Save Changes' }).click();
  await expect(page.getByText('Category Updated')).toBeVisible();

  await openForm();
  await page.getByLabel('Category Name').fill(catalog.sacredGeometry.name);
  await page.getByRole('button', { name: 'Save Changes' }).click();
  await expect(
    page.getByText('A category with this name already exists.'),
  ).toBeVisible();
  await page.getByLabel('Category Name').fill(`${name} two`);
  await page.getByRole('button', { name: 'Save Changes' }).click();
  await expect(getRow(page, `${name} two`)).toBeVisible();
});

const requestReturn = async (
  customerPage: Page,
  orderId: string,
  type: 'RETURN' | 'EXCHANGE',
) => {
  const [item] = await db
    .select()
    .from(orderItems)
    .where(eq(orderItems.orderId, orderId));
  const response = await customerPage.request.post(
    `/api/orders/${orderId}/return-requests`,
    {
      headers: { Origin: SITE_URL },
      data: {
        type,
        reason: 'It arrived broken',
        items: [{ orderItemId: item.id, quantity: 1 }],
      },
    },
  );
  await expect(response).toBeOK();
};

const getNotice = async (page: Page, orderId: string) => {
  await page.goto('/en/dashboard');
  await page.getByRole('button', { name: 'Open notifications' }).click();
  return page
    .getByRole('article')
    .filter({ hasText: `order #${orderId.slice(0, 8)}` })
    .filter({ hasText: 'requested' });
};

test('a request is reviewed only once', async ({
  page,
  openWindow,
  signIn,
}) => {
  const customer = await createUser({ name: 'Rosa Return' });
  const customerPage = await openWindow();
  await signIn(customerPage, customer);
  const order = await createOrder({
    userId: customer.id,
    customerName: null,
    items: [{ quantity: 2 }],
  });
  await requestReturn(customerPage, order.id, 'EXCHANGE');
  const otherWindow = await openWindow('employee');
  const notice = await getNotice(page, order.id);
  const otherNotice = await getNotice(otherWindow, order.id);

  await disconnect(page, '/api/return-requests/*');
  await notice.getByRole('button', { name: 'Approve' }).click();
  await expect(notice.getByRole('button', { name: 'Approve' })).toBeEnabled();
  await page.unroute('**/api/return-requests/*');
  await notice.getByRole('button', { name: 'Approve' }).click();
  await expect(page.getByText(/^Exchange approved/)).toBeVisible();

  await otherNotice.getByRole('button', { name: 'Decline' }).click();
  await expect(
    otherWindow.getByText(/^Someone else already reviewed this request/),
  ).toBeVisible();
});

test('the staff knows when a refund did not go through', async ({
  page,
  openWindow,
  signIn,
}) => {
  const customer = await createUser({ name: 'Rosa Return' });
  const customerPage = await openWindow();
  await signIn(customerPage, customer);
  const order = await createOrder({
    userId: customer.id,
    paymentMethod: 'CARD',
    payment: {
      provider: 'STRIPE',
      providerPaymentId: `${REJECTED_REFUND_MARK}-${crypto.randomUUID()}`,
      amountCents: 2_120,
    },
  });
  await requestReturn(customerPage, order.id, 'RETURN');
  const notice = await getNotice(page, order.id);
  await notice.getByRole('button', { name: 'Approve' }).click();
  await expect(
    page.getByText(/^Return approved, but the refund of/),
  ).toBeVisible();
  await page.keyboard.press('Escape');

  await disconnect(page, '/api/refunds/*');
  await page.goto('/en/dashboard/orders');
  await getRow(page, `#${order.id.slice(0, 8)}`)
    .getByRole('button', { name: 'View order details' })
    .click();
  const details = page.getByRole('dialog');
  await details.getByRole('button', { name: 'Try again' }).click();
  await expect(page.locator('[data-sonner-toast]').first()).toBeVisible();
  await expect(
    details.getByRole('button', { name: 'Try again' }),
  ).toBeEnabled();

  await customerPage.goto('/en/account');
  await customerPage
    .getByRole('button', { name: 'Open notifications' })
    .click();
  await expect(
    customerPage.getByText(/^Return request for order/),
  ).toBeVisible();
});

test('the notices explain that they could not be loaded', async ({ page }) => {
  await page.route('**/api/notifications*', (route) =>
    route.fulfill({ status: 500, json: { error: 'Not available' } }),
  );
  await page.goto('/en/dashboard');
  await page.getByRole('button', { name: 'Open notifications' }).click();
  await expect(
    page.getByText(/^Notifications could not be loaded/),
  ).toBeVisible();
});

test('a product created while the store is being visited has its page', async ({
  createProduct,
  request,
}) => {
  const earlierProduct = await createProduct();
  const visits = [
    request.get(`/en/store/product/${earlierProduct.id}`),
    request.get('/en/store'),
  ];
  const product = await createProduct();
  await Promise.all(visits);

  const productPage = await request.get(`/en/store/product/${product.id}`);
  expect(await productPage.text()).toContain(product.name);
});

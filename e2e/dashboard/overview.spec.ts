import { expect, test } from '../fixtures';
import { createOrder, createUser } from '../support/database';
import { getSessionFile } from '../support/users';

test.use({ storageState: getSessionFile('employee') });

test('the staff opens every section from the menu', async ({ page }) => {
  await createOrder({
    userId: (await createUser({ name: 'Sofia Sales' })).id,
  });
  await page.goto('/en/dashboard');
  await expect(page.getByText('Sales Overview')).toBeVisible();
  for (const [name, path] of [
    ['Products', 'products'],
    ['Categories', 'categories'],
    ['Orders', 'orders'],
    ['Reports', 'reports'],
  ]) {
    await page
      .getByRole('navigation')
      .getByRole('link', { name, exact: true })
      .first()
      .click();
    await expect(page).toHaveURL(new RegExp(`/en/dashboard/${path}$`));
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  }
});

test('the charts explain each value', async ({ page }) => {
  await createOrder({
    userId: (await createUser({ name: 'Sofia Sales' })).id,
  });
  await page.goto('/en/dashboard');
  const bars = page.locator('.recharts-bar-rectangle path');
  await bars.last().hover();
  await expect(
    page.locator('.recharts-tooltip-wrapper').first(),
  ).toBeAttached();
});

test('the staff chooses the period of the report', async ({ page }) => {
  await createOrder({
    userId: (await createUser({ name: 'Sofia Sales' })).id,
  });
  await page.goto('/en/dashboard/reports');
  await expect(
    page.getByRole('heading', { name: 'Financial Reports' }),
  ).toBeVisible();
  await page.getByLabel('Report period').click();
  await page.getByRole('option', { name: 'This month' }).click();
  await page.getByRole('button', { name: 'View report' }).click();
  await expect(page).toHaveURL(/period=this-month/);
  await expect(
    page
      .getByRole('table', { name: 'Sales history' })
      .getByText(/Seed of Life/)
      .first(),
  ).toBeVisible();

  await page.getByLabel('Report period').click();
  await page.getByRole('option', { name: 'Choose dates' }).click();
  await page.getByLabel('From', { exact: true }).fill('2026-06-10');
  await page.getByLabel('To', { exact: true }).fill('2026-06-01');
  await page.getByRole('button', { name: 'View report' }).click();
  await expect(
    page.getByText('Choose a date between the start date and today'),
  ).toBeVisible();
  await page.getByLabel('To', { exact: true }).fill('2026-06-30');
  await page.getByRole('button', { name: 'View report' }).click();
  await expect(page).toHaveURL(/from=2026-06-10/);
  await expect(page.getByText('No sales in this period')).toBeVisible();

  await page.goto('/en/dashboard/reports?period=nonsense');
  await expect(
    page.getByText(/^The period in the address is not valid/),
  ).toBeVisible();
});

test('only the right people enter the dashboard', async ({
  page,
  openWindow,
  signIn,
}) => {
  for (const path of ['users', 'activity']) {
    await page.goto(`/en/dashboard/${path}`);
    await expect(page).toHaveURL('/en/dashboard');
  }
  await page.goto('/en/dashboard/products');
  await expect(
    page.getByRole('button', { name: 'Delete product' }),
  ).toHaveCount(0);

  const visitor = await openWindow();
  await visitor.goto('/en/dashboard');
  await expect(visitor).toHaveURL('/en/login');
  await signIn(visitor, await createUser({ name: 'Carla Customer' }));
  await visitor.goto('/en/dashboard');
  await expect(visitor).toHaveURL('/en');
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('the staff moves with the dashboard menu', async ({ page }) => {
    await page.goto('/en/dashboard');
    await page
      .getByRole('navigation', { name: 'Dashboard' })
      .getByRole('link', { name: 'Orders' })
      .click();
    await expect(page).toHaveURL('/en/dashboard/orders');
  });
});

test('the store has its chat and footer again after the dashboard', async ({
  page,
}) => {
  const chatButton = page.getByRole('button', { name: 'Open chat' });
  const footer = page.getByRole('contentinfo');
  await page.goto('/en/dashboard');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Dashboard' }),
  ).toBeVisible();
  await expect(chatButton).toBeHidden();
  await expect(footer).toBeHidden();

  await page
    .getByRole('banner')
    .getByRole('link', { name: 'Flower Essence' })
    .click();
  await expect(page).toHaveURL('/en/store?category=flower-essence');
  await expect(chatButton).toBeVisible();
  await expect(footer).toBeVisible();

  await page.goBack();
  await expect(page).toHaveURL('/en/dashboard');
  await expect(chatButton).toBeHidden();
});

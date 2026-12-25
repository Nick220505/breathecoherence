import {
  addCalendarDays,
  getCurrentDateInFlorida,
} from '@/features/appointments/dates';

import { expect, test } from '../fixtures';
import { catalog, essences } from '../support/catalog';
import {
  createAppointment,
  createOrder,
  createUser,
} from '../support/database';
import { getSessionFile } from '../support/users';

test.use({ storageState: getSessionFile('admin') });

test('the report shows blends, deleted products and appointments', async ({
  page,
  createProduct,
}) => {
  const essence = await createProduct({
    categoryId: catalog.flowerEssences.id,
  });
  const customer = await createUser({ name: 'Sofia Sales' });
  const therapist = await createUser({ name: 'Theo', role: 'THERAPIST' });
  const deletedProduct = `Deleted ${crypto.randomUUID()}`;
  await createOrder({
    userId: customer.id,
    totalCents: 8_480,
    items: [
      { productName: deletedProduct },
      {
        productName: 'Custom Blend',
        customBlendEssenceIds: [essence.id],
        base: 'water',
      },
      { productName: 'Old blend', customBlendEssenceIds: ['gone', 'aspen'] },
      { productId: essences[2].id, productName: 'Beech', base: 'water' },
    ],
  });
  await createAppointment({
    therapistId: therapist.id,
    customerId: customer.id,
    appointmentDate: addCalendarDays(getCurrentDateInFlorida(), -1),
    hour: 9,
  });
  await page.goto('/en/dashboard/reports');
  const history = page.getByRole('table', { name: 'Sales history' });
  await expect(history.getByText(new RegExp(deletedProduct))).toBeVisible();
  await expect(history.getByText('Uncategorized').first()).toBeVisible();
  await expect(
    history.getByText(/\d+ therapeutic appointments?/).first(),
  ).toBeVisible();

  await page.goto('/es/dashboard/reportes');
  await expect(
    page.getByText(new RegExp(`Mezcla Personalizada \\(${essence.name}`)),
  ).toBeVisible();
});

test('every period of the report opens', async ({ page }) => {
  for (const [name, period] of [
    ['Last month', 'last-month'],
    ['This quarter', 'this-quarter'],
    ['Last quarter', 'last-quarter'],
    ['This year', 'this-year'],
    ['Last year', 'last-year'],
    ['Last 12 months', 'last-12-months'],
  ]) {
    await page.goto('/en/dashboard/reports?period=this-month');
    await page.getByLabel('Report period').click();
    await page.getByRole('option', { name, exact: true }).click();
    await page.getByRole('button', { name: 'View report' }).click();
    await expect(page).toHaveURL(new RegExp(`period=${period}`));
    await expect(page.getByLabel('Report period')).toHaveText(name);
  }
});

test('the dashboard shows the sales of each period', async ({ page }) => {
  const customer = await createUser({ name: 'Sofia Sales' });
  await createOrder({ userId: customer.id });
  await page.goto('/en/dashboard');
  const periods = page.getByRole('group', { name: 'Sales period' });
  for (const name of ['Month', 'Year']) {
    const period = periods.getByRole('button', { name });
    await period.click();
    await expect(period).toHaveAttribute('aria-pressed', 'true');
  }
  const bar = page.locator('.recharts-bar-rectangle path').first();
  await bar.hover({ force: true });
  await expect(page.locator('.recharts-tooltip-wrapper').first()).toBeVisible();
});

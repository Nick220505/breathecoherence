import { expect, test } from '../fixtures';
import { createOrder } from '../support/database';

test('the result page explains that it could not check the payment', async ({
  page,
  customer,
}) => {
  const order = await createOrder({ userId: customer.id });
  await page.route(`**/api/orders/${order.id}*`, (route) => route.abort());
  await page.goto(`/en/checkout/success?order_id=${order.id}`);
  await expect(page.getByText('Error fetching order details')).toBeVisible();

  await page.unroute(`**/api/orders/${order.id}*`);
  await page.reload();
  await expect(page.getByText('$21.20')).toBeVisible();
});

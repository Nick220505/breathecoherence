import es from '@/messages/es.json' with { type: 'json' };

import { expect, test } from '../fixtures';
import { waitForEmail } from '../support/services';
import { address } from '../support/shopping';

test('a customer buys in Spanish', async ({
  page,
  customer,
  createProduct,
}) => {
  const product = await createProduct();
  await page.goto(`/es/tienda/producto/${product.id}`);
  await expect(
    page.getByRole('heading', { name: `${product.name} (es)` }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: es.AddToCartButton.addToCart })
    .click();
  await page.goto('/es/pagar');

  const fields = es.ShippingFormFields;
  await page.getByLabel(fields.name).fill(address.name);
  await page.getByLabel(fields.email).fill(customer.email);
  await page.getByLabel(fields.address, { exact: true }).fill(address.street);
  await page.getByLabel(fields.state).click();
  await page.getByRole('option', { name: address.state }).click();
  await page.getByLabel(fields.city).fill(address.city);
  await page.getByLabel(fields.zipCode).fill(address.zipCode);
  await page
    .getByRole('radio', { name: es.CheckoutPaymentMethod.physicalPayment })
    .click();
  await page
    .getByRole('button', { name: es.CheckoutPaymentMethod.placePhysicalOrder })
    .click();

  await expect(
    page.getByRole('heading', { name: es.SuccessHeading.physicalTitle }),
  ).toBeVisible();
  await waitForEmail(customer.email, /pedido/i);
  await page.getByRole('link', { name: es.CheckoutSuccess.viewOrder }).click();
  await expect(page).toHaveURL(/\/es\/cuenta\/pedidos\//);
  await expect(page.getByText(`${product.name} (es)`)).toBeVisible();
});

import { expect, test } from '../fixtures';
import { seedOfLife } from '../support/catalog';

test('a visitor goes from the home page to a product', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL('/en');
  await expect(
    page.getByRole('heading', {
      name: 'Sacred geometry and flower essences',
    }),
  ).toBeVisible();

  await page.getByRole('link', { name: 'Shop the collection' }).click();
  await expect(page).toHaveURL('/en/store');
  await page
    .getByRole('main')
    .getByRole('link', { name: new RegExp(seedOfLife.name) })
    .first()
    .click();

  await expect(page).toHaveURL(`/en/store/product/${seedOfLife.id}`);
  await expect(
    page.getByRole('heading', { name: seedOfLife.name }),
  ).toBeVisible();
  await expect(
    page.getByRole('main').getByText('$22.00').first(),
  ).toBeVisible();

  await page
    .getByRole('navigation', { name: 'Breadcrumb' })
    .getByRole('link', { name: 'Store' })
    .click();
  await expect(page).toHaveURL('/en/store');
});

test('a visitor sees only the products of one category', async ({ page }) => {
  await page.goto('/en');
  await page.getByRole('banner').getByRole('link', { name: 'Store' }).click();
  await expect(page).toHaveURL('/en/store');
  await page
    .getByRole('main')
    .getByRole('link', { name: 'Flower Essence', exact: true })
    .click();

  await expect(page).toHaveURL('/en/store?category=flower-essence');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Flower Essence' }),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: /^Agrimony/ })).toBeVisible();
  await expect(
    page.getByRole('link', { name: new RegExp(`^${seedOfLife.name}`) }),
  ).toBeHidden();
});

test('a visitor learns about flower essences', async ({ page }) => {
  await page.goto('/en/store/flower-essences');
  await expect(
    page.getByRole('heading', { name: 'Understanding flower essences' }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'See our flower essences' }).click();
  await expect(page).toHaveURL('/en/store?category=flower-essence');
});

test('a visitor searches the store and sorts the results', async ({ page }) => {
  await page.goto('/en/store?category=flower-essence');
  await page
    .getByRole('searchbox', { name: 'Search by name or use' })
    .fill('agri');
  await expect(page.getByText('1 product', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Agrimony' })).toBeVisible();

  await page.getByRole('searchbox').fill('nothing has this name');
  await expect(page.getByText('No products found')).toBeVisible();
  await page.getByRole('button', { name: 'Clear search' }).last().click();
  await page.getByRole('combobox', { name: 'Sort by' }).selectOption('Name');
  await expect(
    page.getByRole('main').getByRole('article').nth(1),
  ).toContainText('Agrimony');
});

test('a product that does not exist has its own page', async ({ page }) => {
  await page.goto('/en/store/product/missing');
  await expect(
    page.getByRole('heading', { name: 'Product Not Found' }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Back to Store' }).click();
  await expect(page).toHaveURL('/en/store');
});

test('an address that does not exist shows the not found page', async ({
  page,
}) => {
  const response = await page.goto('/en/this-page-does-not-exist');
  expect(response?.status()).toBe(404);
  await expect(page.getByText('Page not found')).toBeVisible();
});

test('a visitor changes the language and stays on the same product', async ({
  page,
}) => {
  await page.goto(`/en/store/product/${seedOfLife.id}`);
  await page.getByRole('button', { name: 'Toggle language' }).click();
  await page.getByRole('menuitem', { name: 'Switch to Spanish' }).click();

  await expect(page).toHaveURL(`/es/tienda/producto/${seedOfLife.id}`);
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await expect(
    page.getByRole('button', { name: 'Agregar al carrito' }),
  ).toBeVisible();
});

test('a visitor chooses the dark theme and it is remembered', async ({
  page,
}) => {
  await page.goto('/en');
  await page.getByRole('button', { name: 'Toggle theme' }).click();
  await page.getByRole('menuitem', { name: 'Dark' }).click();
  await expect(page.locator('html')).toHaveClass(/dark/);

  await page.reload();
  await expect(page.locator('html')).toHaveClass(/dark/);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('a visitor moves with the menu', async ({ page }) => {
    await page.goto('/en');
    await page.getByRole('button', { name: 'Open menu' }).click();
    const menu = page.getByRole('dialog', { name: 'Menu' });
    await menu.getByRole('link', { name: 'Appointments' }).click();
    await expect(page).toHaveURL('/en/therapeutic-appointments');

    await expect(menu).toBeHidden();
    await expect(
      page.getByRole('heading', { name: 'Therapeutic Appointments' }),
    ).toBeVisible();

    await page.getByRole('button', { name: 'Open menu' }).click();
    await menu.getByRole('link', { name: 'Flower Essence' }).click();
    await expect(page).toHaveURL('/en/store?category=flower-essence');
    await expect(menu).toBeHidden();
  });
});

for (const [language, address] of [
  ['English', '/en/store'],
  ['Spanish', '/es/tienda'],
]) {
  test(`a shared link shows the image of the store in ${language}`, async ({
    page,
    request,
  }) => {
    await page.goto(address);
    const imageAddress = await page
      .locator('meta[property="og:image"]')
      .getAttribute('content');
    const { pathname, search } = new URL(imageAddress ?? '');
    expect(pathname).toBe(`/${address.slice(1, 3)}/opengraph-image`);

    const image = await request.get(`${pathname}${search}`);
    expect(image.status()).toBe(200);
    expect(image.headers()['content-type']).toBe('image/png');
  });
}

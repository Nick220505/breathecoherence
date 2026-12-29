import { expect, test } from '../fixtures';

const profile = { name: 'Changed From Outside' };

test('a page of another site cannot change anything', async ({
  page,
  customer,
}) => {
  await page.goto('/en/account');

  for (const site of ['cross-site', 'same-site']) {
    const response = await page.request.post('/api/auth/update-user', {
      data: profile,
      headers: { 'Sec-Fetch-Site': site },
    });
    expect(response.status()).toBe(403);
    expect(await response.json()).toEqual({
      error: 'Requests from other sites are not allowed',
    });
  }
  await page.reload();
  await expect(page.getByText(`Welcome back, ${customer.name}`)).toBeVisible();
});

test('another site can still open what everybody reads', async ({
  request,
}) => {
  const response = await request.get('/api/auth/get-session', {
    headers: { 'Sec-Fetch-Site': 'cross-site' },
  });
  expect(response.status()).toBe(200);
});

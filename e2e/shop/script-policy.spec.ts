import { expect, test } from '../fixtures';

test('a script from an unknown site never runs and is reported', async ({
  page,
}) => {
  await page.route('https://ads.test/**', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: 'document.title = "Changed by another site";',
    }),
  );
  const response = await page.goto('/en');
  const headers = response?.headers() ?? {};
  expect(headers['content-security-policy']).toContain("default-src 'self'");
  expect(headers['cross-origin-opener-policy']).toBe(
    'same-origin-allow-popups',
  );
  expect(headers).not.toHaveProperty('x-powered-by');
  const title = await page.title();

  const report = page.waitForRequest('**/api/script-policy-reports');
  const isLoaded = await page.evaluate(
    () =>
      new Promise<boolean>((resolve) => {
        const script = document.createElement('script');
        script.src = 'https://ads.test/script.js';
        script.addEventListener('load', () => resolve(true));
        script.addEventListener('error', () => resolve(false));
        document.head.append(script);
      }),
  );

  expect(isLoaded).toBe(false);
  await report;
  await expect(page).toHaveTitle(title);
});

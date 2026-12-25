import type { Page } from '@playwright/test';

/** Cuts the requests that change data, as when the connection is lost. */
export async function disconnect(page: Page, path: string): Promise<void> {
  await page.route(`**${path}`, (route) =>
    route.request().method() === 'GET' ? route.fallback() : route.abort(),
  );
}

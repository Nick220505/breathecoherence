import type { BrowserContext } from '@playwright/test';

import { SITE_URL } from '../services/settings';
import { keepCoverage } from './browser-coverage';
import { fakePayPalScript, fakeStripeScript } from './payment-scripts';
import { callService } from './services';

const FAKE_STRIPE_PAYMENT = '**/fake-stripe-payment/*';
const FAKE_PAYPAL_APPROVAL = '**/fake-paypal-approval/*';

const getLastPathPart = (url: string): string =>
  new URL(url).pathname.split('/').at(-1) ?? '';

/** The browser only reaches the store: the payment scripts are replaced. */
export async function replaceBrowserServices(
  context: BrowserContext,
): Promise<void> {
  await context.route(
    (url) => url.origin !== SITE_URL,
    (route) => route.abort(),
  );
  await context.route('https://js.stripe.com/**', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: `(${fakeStripeScript.toString()})()`,
    }),
  );
  await context.route('https://www.sandbox.paypal.com/web-sdk/**', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: `(${fakePayPalScript.toString()})()`,
    }),
  );
  await context.route(FAKE_STRIPE_PAYMENT, async (route) => {
    await keepCoverage(route.request().frame().page());
    await callService('pay-with-card', getLastPathPart(route.request().url()));
    await route.fulfill({ json: {} });
  });
  await context.route(FAKE_PAYPAL_APPROVAL, async (route) => {
    await callService(
      'approve-paypal-order',
      getLastPathPart(route.request().url()),
    );
    await route.fulfill({ json: {} });
  });
}

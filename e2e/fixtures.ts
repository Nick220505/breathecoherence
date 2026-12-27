import {
  expect,
  test as base,
  type BrowserContext,
  type Page,
} from '@playwright/test';

import type { User } from '@/features/auth/schema';
import type { Product } from '@/features/products/schema';
import type { CreateProduct } from '@/features/products/validators';

import { SITE_URL } from './services/settings';
import { getAddressHeaders } from './support/address';
import {
  keepCoverage,
  saveCoverage,
  startCoverage,
} from './support/browser-coverage';
import { replaceBrowserServices } from './support/browser-services';
import { catalog } from './support/catalog';
import { createUser } from './support/database';
import { turnOnTwoSteps } from './support/two-step';
import { getSessionFile, PASSWORD, type StaffRole } from './support/users';

interface Fixtures {
  /** Signs a user in, in the browser window of that page. */
  signIn: (page: Page, user: Pick<User, 'email'>) => Promise<void>;
  /** The same for the staff, who need the second step to do their work. */
  signInStaff: (page: Page, user: Pick<User, 'email'>) => Promise<void>;
  /** A new customer that is already signed in on `page`. */
  customer: User;
  /** Opens another browser window, for a visitor or a member of the staff. */
  openWindow: (role?: StaffRole) => Promise<Page>;
  /** A product that only this test buys or changes. */
  createProduct: (values?: Partial<CreateProduct>) => Promise<Product>;
}

/** A click or a text would be lost before React controls the page. */
const waitForReact = async (page: Page) => {
  await page.waitForFunction(
    () =>
      document.readyState === 'complete' &&
      !document.getElementById('__next-page-redirect') &&
      [...document.querySelectorAll('[data-slot]')]
        .filter((element) => element.matches('button, input, textarea'))
        .every((element) =>
          Object.keys(element).some((key) => key.startsWith('__reactProps')),
        ),
  );
};

/**
 * A part of the page that arrives late can stay for a moment as a hidden copy
 * after React shows it, so a text would be found twice. Next.js leaves an empty
 * one on the pages that were not found.
 */
const waitForHiddenCopies = async (page: Page) => {
  await page.waitForFunction(() =>
    [...document.querySelectorAll('body > [hidden][id^="S:"]')].every(
      (copy) => !copy.textContent,
    ),
  );
};

const preparePage = async (page: Page) => {
  await startCoverage(page);
  const goto = page.goto.bind(page);
  const reload = page.reload.bind(page);
  page.goto = async (...parameters) => {
    await keepCoverage(page);
    const response = await goto(...parameters);
    await waitForReact(page);
    await waitForHiddenCopies(page);
    return response;
  };
  page.reload = async (...parameters) => {
    await keepCoverage(page);
    const response = await reload(...parameters);
    await waitForReact(page);
    await waitForHiddenCopies(page);
    return response;
  };
};

export const test = base.extend<Fixtures>({
  extraHTTPHeaders: async ({}, provide) => provide(getAddressHeaders()),

  context: async ({ context }, provide) => {
    await replaceBrowserServices(context);
    await provide(context);
  },

  page: async ({ page }, provide) => {
    await preparePage(page);
    await provide(page);
    await saveCoverage(page);
  },

  signIn: async ({}, provide) =>
    provide(async (page, { email }) => {
      const response = await page.request.post('/api/auth/sign-in/email', {
        headers: { Origin: SITE_URL },
        data: { email, password: PASSWORD },
      });
      await expect(response).toBeOK();
    }),

  signInStaff: async ({ signIn }, provide) =>
    provide(async (page, user) => {
      await signIn(page, user);
      await turnOnTwoSteps(page.request);
    }),

  customer: async ({ page, signIn }, provide) => {
    const customer = await createUser({ name: 'Carla Customer' });
    await signIn(page, customer);
    await provide(customer);
  },

  openWindow: async ({ browser }, provide) => {
    const contexts = new Array<BrowserContext>();
    await provide(async (role) => {
      const context = await browser.newContext({
        baseURL: SITE_URL,
        reducedMotion: 'reduce',
        extraHTTPHeaders: getAddressHeaders(),
        storageState: role && getSessionFile(role),
      });
      contexts.push(context);
      await replaceBrowserServices(context);
      const page = await context.newPage();
      await preparePage(page);
      return page;
    });
    for (const context of contexts) {
      for (const page of context.pages()) await saveCoverage(page);
      await context.close();
    }
  },

  createProduct: async ({ playwright }, provide) => {
    const request = await playwright.request.newContext({
      baseURL: SITE_URL,
      storageState: getSessionFile('employee'),
    });
    await provide(async (values) => {
      const data = {
        name: `Figure ${crypto.randomUUID()}`,
        description: 'A figure made for one test',
        categoryId: catalog.sacredGeometry.id,
        image: null,
        priceCents: 2_000,
        stock: 10,
        minStock: 1,
        ...values,
      };
      const response = await request.post('/api/products', { data });
      await expect(response).toBeOK();
      const product: Product = await response.json();
      return product;
    });
    await request.dispose();
  },
});

export { expect };

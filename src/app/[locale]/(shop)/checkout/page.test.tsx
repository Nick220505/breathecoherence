import { cleanup, render, screen } from '@testing-library/react';
import { createTranslator } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import en from '@/messages/en.json';

import CheckoutPage, { generateMetadata } from './page';

vi.mock('next-intl/server', () => ({
  getTranslations: (namespace: 'CheckoutPage') =>
    Promise.resolve(
      createTranslator({ locale: 'en', messages: en, namespace }),
    ),
}));
vi.mock('@/lib/paypal/environment', () => ({ PAYPAL_ENVIRONMENT: 'sandbox' }));
vi.mock('@/components/providers/paypal-provider', () => ({
  PayPalProvider: ({
    environment,
    children,
  }: {
    environment: string;
    children: React.ReactNode;
  }) => <section aria-label={`PayPal ${environment}`}>{children}</section>,
}));
vi.mock('./components/checkout', () => ({ Checkout: () => <p>checkout</p> }));

afterEach(() => {
  cleanup();
});

describe('CheckoutPage', () => {
  test('gives the checkout the PayPal environment of the server', () => {
    render(<CheckoutPage />);

    expect(
      screen.getByRole('region', { name: 'PayPal sandbox' }),
    ).toHaveTextContent('checkout');
  });

  test('describes the page to the browser and stays out of the search engines', async () => {
    expect(await generateMetadata()).toEqual({
      title: 'Secure Checkout',
      description: en.CheckoutPage.metadataDescription,
      robots: { index: false },
    });
  });
});

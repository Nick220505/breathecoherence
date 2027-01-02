import type { PayPalProvider as PayPalSdkProvider } from '@paypal/react-paypal-js';
import { cleanup, render, screen } from '@testing-library/react';
import { NextIntlClientProvider, type Locale } from 'next-intl';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { PayPalProvider } from './paypal-provider';

const { mockSdkProvider } = vi.hoisted(() => ({ mockSdkProvider: vi.fn() }));

vi.mock('@paypal/react-paypal-js', () => ({
  PayPalProvider: ({
    children,
    ...options
  }: React.ComponentProps<typeof PayPalSdkProvider>) => {
    mockSdkProvider(options);
    return children;
  },
}));

beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_PAYPAL_CLIENT_ID', 'client-id');
});

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe('PayPalProvider', () => {
  test.each<[Locale, 'sandbox' | 'production', string]>([
    ['en', 'sandbox', 'en-US'],
    ['es', 'production', 'es-US'],
  ])(
    'loads PayPal, Venmo and cards for %s in %s',
    (locale, environment, paypalLocale) => {
      render(
        <NextIntlClientProvider locale={locale}>
          <PayPalProvider environment={environment}>
            <button type="button">Pay</button>
          </PayPalProvider>
        </NextIntlClientProvider>,
      );

      expect(screen.getByRole('button', { name: 'Pay' })).toBeInTheDocument();
      expect(mockSdkProvider).toHaveBeenCalledWith({
        clientId: 'client-id',
        environment,
        components: [
          'paypal-payments',
          'venmo-payments',
          'paypal-guest-payments',
        ],
        pageType: 'checkout',
        locale: paypalLocale,
      });
    },
  );
});

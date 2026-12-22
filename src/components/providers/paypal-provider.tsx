'use client';

import { PayPalProvider as PayPalSdkProvider } from '@paypal/react-paypal-js/sdk-v6';

import type { PayPalEnvironment } from '@/lib/paypal/types';

interface PayPalProviderProps {
  children: React.ReactNode;
  environment: PayPalEnvironment;
}

export function PayPalProvider({ children, environment }: PayPalProviderProps) {
  return (
    <PayPalSdkProvider
      clientId={process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID}
      environment={environment}
      components={[
        'paypal-payments',
        'venmo-payments',
        'paypal-guest-payments',
      ]}
      pageType="checkout"
    >
      {children}
    </PayPalSdkProvider>
  );
}

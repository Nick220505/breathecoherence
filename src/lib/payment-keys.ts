interface PaymentKeyRule {
  variable: string;
  isLive: (value: string) => boolean;
  liveValue: string;
}

const paymentKeyRules: PaymentKeyRule[] = [
  {
    variable: 'STRIPE_SECRET_KEY',
    isLive: (value) => /^(sk|rk)_live_/.test(value),
    liveValue: 'a key that starts with sk_live_ or rk_live_',
  },
  {
    variable: 'NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY',
    isLive: (value) => value.startsWith('pk_live_'),
    liveValue: 'a key that starts with pk_live_',
  },
  {
    variable: 'PAYPAL_ENV',
    isLive: (value) => value === 'live',
    liveValue: '"live"',
  },
];

/** The values never appear in the answer, because it ends in the build log. */
export function getMisplacedPaymentKeys(
  environment: Record<string, string | undefined>,
): string[] {
  const { VERCEL_ENV } = environment;

  if (VERCEL_ENV === 'production') {
    return paymentKeyRules
      .filter(({ variable, isLive }) => !isLive(environment[variable] ?? ''))
      .map(
        ({ variable, liveValue }) => `${variable} must be ${liveValue} here`,
      );
  }

  if (VERCEL_ENV === 'preview') {
    return paymentKeyRules
      .filter(({ variable, isLive }) => isLive(environment[variable] ?? ''))
      .map(
        ({ variable }) => `${variable} takes real money and must not be here`,
      );
  }

  return [];
}

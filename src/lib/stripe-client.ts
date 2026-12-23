import { loadStripe, type StripeConstructorOptions } from '@stripe/stripe-js';

export function loadLocalizedStripe(
  locale: StripeConstructorOptions['locale'],
) {
  const stripePublishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;

  if (!stripePublishableKey) {
    throw new Error(
      'Missing NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY environment variable',
    );
  }

  return loadStripe(stripePublishableKey, { locale });
}

import 'server-only';

import Stripe from 'stripe';

const stripeSecretKey = process.env.STRIPE_SECRET_KEY;

if (!stripeSecretKey) {
  throw new Error('Missing STRIPE_SECRET_KEY environment variable');
}

const REQUEST_TIMEOUT_MS = 20_000;

export const stripe = new Stripe(stripeSecretKey, {
  timeout: REQUEST_TIMEOUT_MS,
});

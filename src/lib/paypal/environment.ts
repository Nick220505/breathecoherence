import 'server-only';

import type { PayPalEnvironment } from './types';

export const PAYPAL_ENVIRONMENT: PayPalEnvironment =
  process.env.PAYPAL_ENV === 'live' ? 'production' : 'sandbox';

export const PAYPAL_API_BASE =
  PAYPAL_ENVIRONMENT === 'production'
    ? 'https://api-m.paypal.com'
    : 'https://api-m.sandbox.paypal.com';

export const PAYPAL_CURRENCY = 'USD';
export const PAYPAL_COUNTRY_CODE = 'US';
export const ACCESS_TOKEN_EXPIRY_BUFFER_SECONDS = 300;

export const PAYPAL_API_BASE =
  process.env.PAYPAL_ENV === 'live'
    ? 'https://api-m.paypal.com'
    : 'https://api-m.sandbox.paypal.com';

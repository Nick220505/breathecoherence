/** What a program would repeat: creating accounts, asking for emails and trying cards. */
export const BOT_CHECKED_AUTH_PATHS = [
  '/sign-up/email',
  '/email-otp/request-password-reset',
];

export const BOT_CHECKED_API_PATHS = [
  ...BOT_CHECKED_AUTH_PATHS.map((path) => `/api/auth${path}`),
  '/api/stripe/create-payment-intent',
  '/api/paypal/create-order',
];

export const BOT_CHECK_TIMEOUT_IN_MILLISECONDS = 3_000;

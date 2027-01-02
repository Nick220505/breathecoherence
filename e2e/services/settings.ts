const DEFAULT_SITE_PORT = 3100;

export const SITE_PORT = Number(process.env.E2E_PORT ?? DEFAULT_SITE_PORT);
export const SITE_URL = `http://localhost:${SITE_PORT}`;
export const SERVICES_PORT = SITE_PORT + 1;
export const SERVICES_URL = `http://127.0.0.1:${SERVICES_PORT}`;

export const PHOTOS_URL =
  'https://wbym38f3xx6p9res.public.blob.vercel-storage.com';
/** A drawing that somebody left in the photo store. */
export const DRAWING_URL = `${PHOTOS_URL}/products/drawing.svg`;
export const LEAKED_PASSWORD = 'password-from-a-public-leak';
export const UNREACHABLE_EMAIL_PREFIX = 'unreachable';
export const NO_PAYMENTS_EMAIL_PREFIX = 'no-payments';
export const REJECTED_PAYPAL_EMAIL_PREFIX = 'rejected-by-paypal';
export const DECLINED_CAPTURE_EMAIL_PREFIX = 'declined-capture';
export const CHANGED_AMOUNT_EMAIL_PREFIX = 'changed-amount';
export const ASSISTANT_OUTAGE = 'the assistant is down';
/** The assistant writes the start of the answer and then loses the connection. */
export const ASSISTANT_INTERRUPTION = 'stop halfway';
/** The assistant writes the start of the answer and waits before the rest. */
export const SLOW_ANSWER = 'take your time';
export const ORDERS_QUESTION = 'what do you know about my orders';
export const VALID_PAYPAL_SIGNATURE = 'signed-by-paypal';
/** A refund that somebody made in the dashboard of PayPal, for $21.20. */
export const DASHBOARD_REFUND_PREFIX = 'made-in-the-dashboard';
/** Stripe Tax answers these ZIP codes with an error. */
export const UNKNOWN_ZIP_CODE = '00000';
export const TAX_OUTAGE_ZIP_CODE = '34999';
export const REJECTED_REFUND_MARK = 'rejected-refund';
export const PENDING_REFUND_MARK = 'pending-refund';

/** Values that only exist in the tests, so no real account is ever used. */
export const testCredentials = {
  BETTER_AUTH_SECRET: 'only-for-browser-tests-at-least-32-characters',
  EMAIL_FROM: 'store@example.com',
  RESEND_API_KEY: 're_only_for_tests',
  ALERT_EMAIL: 'alerts@example.com',
  CRON_SECRET: 'only-for-browser-tests',
  DEEPL_API_KEY: 'only-for-tests:fx',
  GEMINI_API_KEY: 'only-for-tests',
  BLOB_READ_WRITE_TOKEN: 'vercel_blob_rw_wbym38f3xx6p9res_only-for-tests',
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: 'pk_test_only_for_tests',
  STRIPE_SECRET_KEY: 'sk_test_only_for_tests',
  STRIPE_WEBHOOK_SECRET: 'whsec_only_for_tests',
  NEXT_PUBLIC_PAYPAL_CLIENT_ID: 'only-for-tests',
  PAYPAL_CLIENT_SECRET: 'only-for-tests',
  PAYPAL_WEBHOOK_ID: 'only-for-tests',
  PAYPAL_ENV: 'sandbox',
};

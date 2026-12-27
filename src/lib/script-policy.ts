import { z } from 'zod';

const MAX_LOGGED_LENGTH = 200;
const STRIPE_LINK_HOSTS = ['https://link.com', 'https://*.link.com'] as const;
const PAYPAL_HOSTS = [
  'https://*.paypal.com',
  'https://*.paypalobjects.com',
] as const;

export const SCRIPT_POLICY_REPORTS_PATH = '/api/script-policy-reports';

const loggedText = z
  .string()
  .transform((text) =>
    text.replaceAll(/[^\x20-\x7e]/g, '').slice(0, MAX_LOGGED_LENGTH),
  );

const withoutQuery = (address: string) => address.split(/[?#]/)[0];

export const scriptPolicyReportSchema = z.object({
  'csp-report': z.object({
    'blocked-uri': loggedText.transform(withoutQuery),
    'document-uri': loggedText.transform(withoutQuery),
    'effective-directive': loggedText,
  }),
});

export function buildScriptPolicy(photoOrigins: string[]): string {
  const isDevelopment = process.env.NODE_ENV === 'development';
  const directives: Record<string, string[]> = {
    'default-src': ["'self'"],
    'script-src': [
      "'self'",
      "'unsafe-inline'",
      ...(isDevelopment ? ["'unsafe-eval'"] : []),
      'https://js.stripe.com',
      'https://*.js.stripe.com',
      ...PAYPAL_HOSTS,
    ],
    'style-src': ["'self'", "'unsafe-inline'"],
    'img-src': [
      "'self'",
      'data:',
      'blob:',
      ...photoOrigins,
      ...STRIPE_LINK_HOSTS,
      ...PAYPAL_HOSTS,
    ],
    'font-src': ["'self'", ...PAYPAL_HOSTS],
    'connect-src': [
      "'self'",
      'https://api.stripe.com',
      ...STRIPE_LINK_HOSTS,
      ...PAYPAL_HOSTS,
    ],
    'frame-src': [
      "'self'",
      'https://js.stripe.com',
      'https://*.js.stripe.com',
      'https://hooks.stripe.com',
      ...STRIPE_LINK_HOSTS,
      ...PAYPAL_HOSTS,
    ],
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'"],
    'frame-ancestors': ["'self'"],
    'report-uri': [SCRIPT_POLICY_REPORTS_PATH],
  };

  return Object.entries(directives)
    .map(([name, values]) => [name, ...values].join(' '))
    .join('; ');
}

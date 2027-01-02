interface EnvironmentRequirement {
  variables: string[];
  purpose: string;
}

const environmentRequirements: EnvironmentRequirement[] = [
  { variables: ['DATABASE_URL'], purpose: 'every page and purchase' },
  { variables: ['BETTER_AUTH_SECRET'], purpose: 'signing in' },
  { variables: ['EMAIL_FROM'], purpose: 'every email' },
  { variables: ['RESEND_API_KEY'], purpose: 'every email' },
  { variables: ['ALERT_EMAIL'], purpose: 'receiving error alerts' },
  { variables: ['CRON_SECRET'], purpose: 'scheduled jobs' },
  { variables: ['DEEPL_API_KEY'], purpose: 'translating the catalog' },
  { variables: ['GEMINI_API_KEY'], purpose: 'the chat assistant' },
  {
    variables: ['NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY'],
    purpose: 'card payments',
  },
  { variables: ['STRIPE_SECRET_KEY'], purpose: 'card payments' },
  {
    variables: ['STRIPE_WEBHOOK_SECRET'],
    purpose: 'confirming card payments when the customer closes the page',
  },
  { variables: ['NEXT_PUBLIC_PAYPAL_CLIENT_ID'], purpose: 'PayPal payments' },
  { variables: ['PAYPAL_CLIENT_SECRET'], purpose: 'PayPal payments' },
  {
    variables: ['PAYPAL_WEBHOOK_ID'],
    purpose: 'confirming PayPal payments when the customer closes the page',
  },
  {
    variables: ['BLOB_STORE_ID', 'BLOB_READ_WRITE_TOKEN'],
    purpose: 'saving product photos',
  },
];

export function getMissingEnvironmentVariables(
  environment: Record<string, string | undefined>,
): string[] {
  return environmentRequirements
    .filter(({ variables }) => !variables.some((name) => environment[name]))
    .map(
      ({ variables, purpose }) =>
        `${variables.join(' or ')} (needed for ${purpose})`,
    );
}

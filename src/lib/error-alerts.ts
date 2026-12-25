import { after } from 'next/server';

import { sendEmail } from './email';

const ALERT_TIMEOUT_MS = 3_000;
const MAX_SUMMARY_LENGTH = 300;
const MAX_ALERT_KEY_LENGTH = 256;
const EMAIL_ADDRESS_PATTERN = /[^\s@"'<>():,;]+@[^\s@"'<>():,;]+/g;
const REPEATED_ALERT_ERRORS = [
  'invalid_idempotent_request',
  'concurrent_idempotent_requests',
];

const sentAlertKeys = new Set<string>();

const summarize = (error: unknown): string => {
  if (error === undefined) return '';
  const { name, message } =
    error instanceof Error ? error : { name: 'Error', message: String(error) };
  const [firstLine] = message.split('\n');
  return `${name}: ${firstLine}`
    .replaceAll(EMAIL_ADDRESS_PATTERN, '[email]')
    .slice(0, MAX_SUMMARY_LENGTH);
};

const isRepeatedAlert = (error: unknown): boolean =>
  error instanceof Error &&
  typeof error.cause === 'object' &&
  error.cause !== null &&
  'name' in error.cause &&
  typeof error.cause.name === 'string' &&
  REPEATED_ALERT_ERRORS.includes(error.cause.name);

const getAlertKey = (title: string, error: unknown): string => {
  const errorName = error instanceof Error ? error.name : '';
  const today = new Date().toISOString().slice(0, 10);
  return ['error-alert', today, process.env.VERCEL_ENV, errorName, title]
    .map((part) => encodeURIComponent(part ?? ''))
    .join('/')
    .slice(0, MAX_ALERT_KEY_LENGTH);
};

const waitForTimeout = () =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ALERT_TIMEOUT_MS);
  });

export async function sendErrorAlert(
  message: string,
  error?: unknown,
): Promise<void> {
  const alertEmail = process.env.ALERT_EMAIL;
  if (!alertEmail) return;

  const title = message.replace(/:$/, '');
  const alertKey = getAlertKey(title, error);
  if (sentAlertKeys.has(alertKey)) return;
  sentAlertKeys.add(alertKey);

  const environment = process.env.VERCEL_ENV ?? 'local';
  const cause = error instanceof Error ? error.cause : undefined;
  const text = [
    title,
    summarize(cause),
    summarize(error),
    `Environment: ${environment}`,
    'The same error is sent at most once a day. The complete log is in Vercel, under Logs.',
  ]
    .filter(Boolean)
    .join('\n\n');

  try {
    await Promise.race([
      sendEmail({
        to: alertEmail,
        subject: `[${environment}] ${title}`,
        text,
        idempotencyKey: alertKey,
      }),
      waitForTimeout(),
    ]);
  } catch (alertError) {
    if (isRepeatedAlert(alertError)) return;
    sentAlertKeys.delete(alertKey);
    console.error('An error alert could not be sent:', alertError);
  }
}

export function reportError(title: string, error?: unknown): void {
  if (error === undefined) console.error(title);
  else console.error(title, error);

  if (!process.env.ALERT_EMAIL) return;

  try {
    after(() => sendErrorAlert(title, error));
  } catch (schedulingError) {
    console.error('An error alert could not be scheduled:', schedulingError);
  }
}

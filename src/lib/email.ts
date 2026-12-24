import type { ReactElement } from 'react';
import { Resend } from 'resend';

type EmailContent =
  | { react: ReactElement; text?: undefined }
  | { text: string; react?: undefined };

type SendEmailOptions = EmailContent & {
  to: string | string[];
  subject: string;
  idempotencyKey?: string;
};

const REPEATED_EMAIL_ERRORS = [
  'invalid_idempotent_request',
  'concurrent_idempotent_requests',
];

export function isRepeatedEmail(error: unknown): boolean {
  return (
    error instanceof Error &&
    typeof error.cause === 'object' &&
    error.cause !== null &&
    'name' in error.cause &&
    typeof error.cause.name === 'string' &&
    REPEATED_EMAIL_ERRORS.includes(error.cause.name)
  );
}

export async function sendEmail({
  to,
  subject,
  idempotencyKey,
  ...content
}: SendEmailOptions) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) throw new Error('Missing RESEND_API_KEY environment variable');

  const fromEmail = process.env.EMAIL_FROM;
  if (!fromEmail) throw new Error('Missing EMAIL_FROM environment variable');

  const resend = new Resend(apiKey);
  const { data, error } = await resend.emails.send(
    {
      from: `Breathe Coherence <${fromEmail}>`,
      to: Array.isArray(to) ? to : [to],
      subject,
      ...content,
    },
    { idempotencyKey },
  );

  if (error) {
    throw new Error(`Failed to send email: ${error.message}`, { cause: error });
  }

  return data;
}

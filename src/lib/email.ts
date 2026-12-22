import type { ReactElement } from 'react';
import { Resend } from 'resend';

if (!process.env.RESEND_API_KEY) {
  throw new Error('Missing RESEND_API_KEY environment variable');
}

if (!process.env.EMAIL_FROM) {
  throw new Error('Missing EMAIL_FROM environment variable');
}

const resend = new Resend(process.env.RESEND_API_KEY);

const FROM_EMAIL = process.env.EMAIL_FROM;

interface SendEmailOptions {
  to: string | string[];
  subject: string;
  react: ReactElement;
  idempotencyKey?: string;
}

export async function sendEmail({
  to,
  subject,
  react,
  idempotencyKey,
}: SendEmailOptions) {
  const { data, error } = await resend.emails.send(
    {
      from: `Breathe Coherence <${FROM_EMAIL}>`,
      to: Array.isArray(to) ? to : [to],
      subject,
      react,
    },
    { idempotencyKey },
  );

  if (error) {
    throw new Error(`Failed to send email: ${error.message}`);
  }

  return data;
}

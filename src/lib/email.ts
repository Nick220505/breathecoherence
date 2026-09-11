import sgMail from '@sendgrid/mail';
import { render } from '@react-email/render';
import type { ReactElement } from 'react';

if (!process.env.SENDGRID_API_KEY) {
  throw new Error('Missing SENDGRID_API_KEY environment variable');
}

if (!process.env.EMAIL_FROM) {
  throw new Error('Missing EMAIL_FROM environment variable');
}

const globalForSendGrid = global as unknown as {
  sendGridConfigured: boolean;
};

if (!globalForSendGrid.sendGridConfigured) {
  sgMail.setApiKey(process.env.SENDGRID_API_KEY);
  globalForSendGrid.sendGridConfigured = true;
}

export const FROM_EMAIL = process.env.EMAIL_FROM;

interface SendEmailOptions {
  to: string | string[];
  subject: string;
  react: ReactElement;
}

export async function sendEmail({ to, subject, react }: SendEmailOptions) {
  await sgMail.send({
    from: `Breathe Coherence <${FROM_EMAIL}>`,
    to,
    subject,
    html: await render(react),
  });
}

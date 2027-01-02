import { expect } from '@playwright/test';

import { SERVICES_URL } from '../services/settings';
import type { SentEmail } from '../services/state';

export async function getEmails(to: string): Promise<SentEmail[]> {
  const response = await fetch(`${SERVICES_URL}/emails`);
  const emails: SentEmail[] = await response.json();
  return emails.filter((email) => email.to === to);
}

/** Waits for an email, because the store sends some of them after answering. */
export async function waitForEmail(
  to: string,
  subject: string | RegExp,
): Promise<SentEmail> {
  let found: SentEmail | undefined;
  await expect(async () => {
    const emails = await getEmails(to);
    found = emails.findLast((email) => email.subject.match(subject));
    expect(found, `email to ${to}: ${String(subject)}`).toBeDefined();
  }).toPass({ timeout: 15_000 });
  if (!found) throw new Error(`No email for ${to}`);
  return found;
}

export async function waitForCode(
  to: string,
  subject: string | RegExp,
): Promise<string> {
  const { html } = await waitForEmail(to, subject);
  const code = />\s*(\d{6})\s*</.exec(html)?.[1];
  if (!code) throw new Error(`The email for ${to} has no code`);
  return code;
}

export async function callService(
  action:
    | 'pay-with-card'
    | 'approve-paypal-order'
    | 'pay-with-paypal'
    | 'save-coverage',
  id = '',
): Promise<Response> {
  return fetch(`${SERVICES_URL}/${action}/${encodeURIComponent(id)}`, {
    method: 'POST',
  });
}

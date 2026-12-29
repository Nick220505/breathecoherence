import { createTranslator, type Locale } from 'next-intl';
import { render } from 'react-email';
import { expect, test, vi } from 'vitest';

import type { SecurityChange } from '@/features/auth/types';
import en from '@/messages/en.json';
import es from '@/messages/es.json';

import {
  getSecurityNoticeEmailSubject,
  SecurityNoticeEmail,
} from './security-notice-email';

const messagesByLocale: Record<Locale, typeof en> = { en, es };

vi.mock('next-intl/server', () => ({
  getTranslations: ({
    locale,
    namespace,
  }: {
    locale: Locale;
    namespace: 'SecurityNoticeEmail' | 'EmailLayout';
  }) =>
    Promise.resolve(
      createTranslator({
        locale,
        messages: messagesByLocale[locale],
        namespace,
      }),
    ),
}));

test.each<[Locale, SecurityChange, string, string]>([
  ['en', 'password', 'password', 'Create a new password'],
  ['en', 'two-step-on', 'turned on', 'Create a new password'],
  ['en', 'two-step-off', 'turned off', 'Create a new password'],
  ['en', 'backup-codes', 'backup codes', 'Create a new password'],
  ['en', 'passkey-added', 'was added', 'Create a new password'],
  ['en', 'passkey-removed', 'was removed', 'Create a new password'],
  ['es', 'passkey-added', 'Se agregó', 'Crear una contraseña nueva'],
  ['es', 'passkey-removed', 'Se quitó', 'Crear una contraseña nueva'],
  ['es', 'password', 'contraseña', 'Crear una contraseña nueva'],
  ['es', 'two-step-on', 'activó', 'Crear una contraseña nueva'],
  ['es', 'two-step-off', 'desactivó', 'Crear una contraseña nueva'],
  ['es', 'backup-codes', 'respaldo', 'Crear una contraseña nueva'],
])(
  'tells the person in %s about the change "%s" and what to do',
  async (locale, change, explanation, resetPassword) => {
    const html = await render(
      <SecurityNoticeEmail
        companyName="Breathe Coherence"
        name="Luis"
        change={change}
        resetPasswordUrl="https://example.com/forgot-password"
        locale={locale}
      />,
    );

    expect(html).toContain('Luis');
    expect(html).toContain(explanation);
    expect(html).toContain(resetPassword);
    expect(html).toContain('href="https://example.com/forgot-password"');
    expect(
      await getSecurityNoticeEmailSubject(change, 'Breathe Coherence', locale),
    ).toContain('Breathe Coherence');
  },
);

import { createTranslator, type Locale } from 'next-intl';
import { render } from 'react-email';
import { describe, expect, test, vi } from 'vitest';

import type { VerificationCodePurpose } from '@/features/auth/types';
import { routing } from '@/i18n/routing';
import en from '@/messages/en.json';
import es from '@/messages/es.json';

import {
  getVerificationEmailSubject,
  VerificationEmail,
} from './verification-email';

const messagesByLocale: Record<Locale, typeof en> = { en, es };

vi.mock('next-intl/server', () => ({
  getTranslations: ({
    locale,
    namespace,
  }: {
    locale: Locale;
    namespace: 'EmailLayout' | 'VerificationEmail';
  }) =>
    Promise.resolve(
      createTranslator({
        locale,
        messages: messagesByLocale[locale],
        namespace,
      }),
    ),
}));

const purposes: VerificationCodePurpose[] = [
  'sign-in',
  'email-verification',
  'forget-password',
  'change-email',
  'current-email',
];

describe('VerificationEmail', () => {
  test.each(purposes)('translates the %s email', async (purpose) => {
    const [english, spanish] = await Promise.all(
      routing.locales.map((locale) =>
        render(
          <VerificationEmail
            verificationCode="123456"
            companyName="Breathe Coherence"
            purpose={purpose}
            locale={locale}
          />,
        ),
      ),
    );

    expect(english).toContain('lang="en"');
    expect(english).toContain('123456');
    expect(english).toContain('This code will expire in 30 minutes.');
    expect(spanish).toContain('lang="es"');
    expect(spanish).not.toContain('lang="en"');
    expect(spanish).toContain('123456');
    expect(spanish).toContain('Este código vence en 30 minutos.');
    expect(spanish).not.toMatch(/following code|VerificationEmail\./);
    expect(await getVerificationEmailSubject(purpose, 'es')).not.toBe(
      await getVerificationEmailSubject(purpose, 'en'),
    );
  });

  test('uses the text for its purpose', async () => {
    expect(await getVerificationEmailSubject('forget-password', 'en')).toBe(
      'Reset your password',
    );
    expect(await getVerificationEmailSubject('forget-password', 'es')).toBe(
      'Restablece tu contraseña',
    );
  });
});

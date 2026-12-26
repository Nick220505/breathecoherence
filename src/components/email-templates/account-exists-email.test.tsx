import { createTranslator, type Locale } from 'next-intl';
import { render } from 'react-email';
import { describe, expect, test, vi } from 'vitest';

import en from '@/messages/en.json';
import es from '@/messages/es.json';

import {
  AccountExistsEmail,
  getAccountExistsEmailSubject,
} from './account-exists-email';

const messagesByLocale: Record<Locale, typeof en> = { en, es };

vi.mock('next-intl/server', () => ({
  getTranslations: ({
    locale,
    namespace,
  }: {
    locale: Locale;
    namespace: 'AccountExistsEmail' | 'EmailLayout';
  }) =>
    Promise.resolve(
      createTranslator({
        locale,
        messages: messagesByLocale[locale],
        namespace,
      }),
    ),
}));

describe('AccountExistsEmail', () => {
  test.each<[Locale, string, string, string]>([
    ['en', 'You already have an account', 'Sign in', 'Reset password'],
    ['es', 'Ya tienes una cuenta', 'Iniciar sesión', 'Restablecer contraseña'],
  ])(
    'tells the person in %s how to sign in',
    async (locale, heading, login, resetPassword) => {
      const html = await render(
        <AccountExistsEmail
          companyName="Breathe Coherence"
          loginUrl="https://example.com/login"
          resetPasswordUrl="https://example.com/forgot-password"
          locale={locale}
        />,
      );

      expect(html).toContain(heading);
      expect(html).toContain(login);
      expect(html).toContain('href="https://example.com/login"');
      expect(html).toContain(resetPassword);
      expect(html).toContain('href="https://example.com/forgot-password"');
      expect(
        await getAccountExistsEmailSubject('Breathe Coherence', locale),
      ).toContain('Breathe Coherence');
    },
  );
});

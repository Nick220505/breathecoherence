import { createTranslator, type Locale } from 'next-intl';
import { render } from 'react-email';
import { describe, expect, test, vi } from 'vitest';

import en from '@/messages/en.json';
import es from '@/messages/es.json';

import { getInvitationEmailSubject, InvitationEmail } from './invitation-email';

const messagesByLocale: Record<Locale, typeof en> = { en, es };

vi.mock('next-intl/server', () => ({
  getTranslations: ({
    locale,
    namespace,
  }: {
    locale: Locale;
    namespace: 'InvitationEmail' | 'EmailLayout';
  }) =>
    Promise.resolve(
      createTranslator({
        locale,
        messages: messagesByLocale[locale],
        namespace,
      }),
    ),
}));

describe('InvitationEmail', () => {
  test.each<[Locale, string, string]>([
    ['en', 'Welcome, Luis', 'Create my password'],
    ['es', 'Te damos la bienvenida, Luis', 'Crear mi contraseña'],
  ])(
    'tells the person in %s how to create a password',
    async (locale, heading, createPassword) => {
      const html = await render(
        <InvitationEmail
          companyName="Breathe Coherence"
          name="Luis"
          createPasswordUrl="https://example.com/forgot-password"
          locale={locale}
        />,
      );

      expect(html).toContain(heading);
      expect(html).toContain(createPassword);
      expect(html).toContain('href="https://example.com/forgot-password"');
      expect(
        await getInvitationEmailSubject('Breathe Coherence', locale),
      ).toContain('Breathe Coherence');
    },
  );
});

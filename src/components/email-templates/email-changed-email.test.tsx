import { createTranslator, type Locale } from 'next-intl';
import { render } from 'react-email';
import { expect, test, vi } from 'vitest';

import en from '@/messages/en.json';
import es from '@/messages/es.json';

import {
  EmailChangedEmail,
  getEmailChangedEmailSubject,
} from './email-changed-email';

const messagesByLocale: Record<Locale, typeof en> = { en, es };

vi.mock('next-intl/server', () => ({
  getTranslations: ({
    locale,
    namespace,
  }: {
    locale: Locale;
    namespace: 'EmailChangedEmail' | 'EmailLayout';
  }) =>
    Promise.resolve(
      createTranslator({
        locale,
        messages: messagesByLocale[locale],
        namespace,
      }),
    ),
}));

test.each<[Locale, string, string]>([
  ['en', 'Hello, Luis', 'If you did not ask for it'],
  ['es', 'Hola, Luis', 'Si no lo pediste'],
])(
  'tells the old address in %s that the email changed',
  async (locale, heading, notRequested) => {
    const html = await render(
      <EmailChangedEmail
        companyName="Breathe Coherence"
        name="Luis"
        locale={locale}
      />,
    );

    expect(html).toContain(heading);
    expect(html).toContain(notRequested);
    expect(
      await getEmailChangedEmailSubject('Breathe Coherence', locale),
    ).toContain('Breathe Coherence');
  },
);

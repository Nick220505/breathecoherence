import { createTranslator, type Locale } from 'next-intl';
import { render } from 'react-email';
import { describe, expect, test, vi } from 'vitest';

import en from '@/messages/en.json';
import es from '@/messages/es.json';

import { EmailLayout } from './email-layout';

const messagesByLocale: Record<Locale, typeof en> = { en, es };

vi.mock('next-intl/server', () => ({
  getTranslations: ({
    locale,
    namespace,
  }: {
    locale: Locale;
    namespace: 'EmailLayout';
  }) =>
    Promise.resolve(
      createTranslator({
        locale,
        messages: messagesByLocale[locale],
        namespace,
      }),
    ),
}));

describe('EmailLayout', () => {
  test.each<[Locale, string]>([
    ['en', 'All rights reserved.'],
    ['es', 'Todos los derechos reservados.'],
  ])('wraps the message in %s', async (locale, rights) => {
    const html = await render(
      <EmailLayout locale={locale} preview="Your code is ready">
        <p>123456</p>
      </EmailLayout>,
    );

    expect(html).toContain(`lang="${locale}"`);
    expect(html).toContain('Your code is ready');
    expect(html).toContain('<p>123456</p>');
    expect(html).toContain('alt="Breathe Coherence"');
    expect(html).toContain(rights);
    expect(html).toContain(String(new Date().getFullYear()));
  });

  test('puts the preview before the message so inboxes show it first', async () => {
    const html = await render(
      <EmailLayout locale="en" preview="Your code is ready">
        <p>123456</p>
      </EmailLayout>,
    );

    expect(html.indexOf('Your code is ready')).toBeLessThan(
      html.indexOf('123456'),
    );
  });
});

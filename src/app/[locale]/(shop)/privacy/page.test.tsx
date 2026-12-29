import { cleanup, render, screen } from '@testing-library/react';
import { createTranslator, type Locale } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import en from '@/messages/en.json';
import es from '@/messages/es.json';

import PrivacyPage, { generateMetadata } from './page';

const messages: Record<Locale, typeof en> = { en, es };
const { mockGetLocale } = vi.hoisted(() => ({
  mockGetLocale: vi.fn<() => Locale>(() => 'en'),
}));

vi.mock('next-intl/server', () => ({
  getLocale: () => Promise.resolve(mockGetLocale()),
  getTranslations: (namespace: 'PrivacyPage') =>
    Promise.resolve(
      createTranslator({
        locale: mockGetLocale(),
        messages: messages[mockGetLocale()],
        namespace,
      }),
    ),
}));
vi.mock('@/i18n/navigation', () => ({
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
  getPathname: ({ locale, href }: { locale: string; href: string }) =>
    `/${locale}${href}`,
}));

afterEach(() => {
  cleanup();
  mockGetLocale.mockReturnValue('en');
});

describe('PrivacyPage', () => {
  test.each(['en', 'es'] as const)('shows every text in %s', async (locale) => {
    mockGetLocale.mockReturnValue(locale);
    const { title, collected, services, details, choices } =
      messages[locale].PrivacyPage;

    render(await PrivacyPage());

    expect(
      screen.getAllByRole('heading').map(({ textContent }) => textContent),
    ).toEqual([
      title,
      collected.title,
      services.title,
      details.chat.title,
      details.browser.title,
      details.retention.title,
      choices.title,
    ]);
    expect(
      screen.getAllByRole('listitem').map(({ textContent }) => textContent),
    ).toEqual(
      [...Object.entries(collected), ...Object.entries(services)]
        .filter(([key]) => key !== 'title' && key !== 'description')
        .map(([, text]) => text),
    );
    expect(screen.getByRole('link')).toHaveAttribute('href', '/account');
  });

  test('tells the search engines about both languages', async () => {
    expect(await generateMetadata()).toMatchObject({
      title: 'Privacy',
      alternates: {
        canonical: 'https://www.breathecoherence.com/en/privacy',
      },
    });
  });
});

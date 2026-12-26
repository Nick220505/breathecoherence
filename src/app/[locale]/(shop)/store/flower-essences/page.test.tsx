import { cleanup, render, screen } from '@testing-library/react';
import { createTranslator, NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import en from '@/messages/en.json';
import es from '@/messages/es.json';

import FlowerEssencesPage, { generateMetadata } from './page';

vi.mock('next-intl/server', () => ({
  getLocale: () => Promise.resolve('en'),
  getTranslations: (namespace: 'FlowerEssencesPage') =>
    Promise.resolve(
      createTranslator({ locale: 'en', messages: en, namespace }),
    ),
}));
vi.mock('@/i18n/navigation', () => ({
  Link: ({
    href,
    children,
  }: {
    href: { pathname: string; query: Record<string, string> };
    children: React.ReactNode;
  }) => (
    <a href={`${href.pathname}?${new URLSearchParams(href.query)}`}>
      {children}
    </a>
  ),
  getPathname: ({ locale, href }: { locale: string; href: string }) =>
    `/${locale}${href}`,
}));

afterEach(() => {
  cleanup();
});

describe('FlowerEssencesPage', () => {
  test('explains the essences under one title', () => {
    render(
      <NextIntlClientProvider locale="en" messages={en}>
        <FlowerEssencesPage />
      </NextIntlClientProvider>,
    );

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Understanding Flower Essences',
      }),
    ).toBeVisible();
    expect(
      screen
        .getAllByRole('heading', { level: 2 })
        .map(({ textContent }) => textContent),
    ).toEqual(['Energy & Vibration', 'Healing Process']);
  });

  test.each([
    {
      locale: 'en' as const,
      messages: en,
      href: '/store?category=flower-essence',
    },
    {
      locale: 'es' as const,
      messages: es,
      href: '/store?categoria=flower-essence',
    },
  ])(
    'opens the essences of the store in $locale',
    ({ locale, messages, href }) => {
      render(
        <NextIntlClientProvider locale={locale} messages={messages}>
          <FlowerEssencesPage />
        </NextIntlClientProvider>,
      );

      expect(
        screen.getByRole('link', { name: messages.FlowerEssencesPage.cta }),
      ).toHaveAttribute('href', href);
    },
  );

  test('tells the search engines about both languages', async () => {
    expect(await generateMetadata()).toEqual({
      title: 'Understanding Flower Essences',
      description: en.FlowerEssencesPage.metadataDescription,
      alternates: {
        canonical: 'https://www.breathecoherence.com/en/store/flower-essences',
        languages: {
          en: 'https://www.breathecoherence.com/en/store/flower-essences',
          es: 'https://www.breathecoherence.com/es/store/flower-essences',
          'x-default':
            'https://www.breathecoherence.com/en/store/flower-essences',
        },
      },
    });
  });
});

import { cleanup, render, screen } from '@testing-library/react';
import { createTranslator, NextIntlClientProvider } from 'next-intl';
import { afterEach, expect, test, vi } from 'vitest';

import en from '@/messages/en.json';

import { HeroSection } from './hero-section';

vi.mock('next-intl/server', () => ({
  getTranslations: (namespace: 'HeroSection') =>
    Promise.resolve(
      createTranslator({ locale: 'en', messages: en, namespace }),
    ),
}));
vi.mock('@/i18n/navigation', () => ({
  Link: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));

afterEach(cleanup);

test('HeroSection says what the shop offers and leads to both services', async () => {
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      {await HeroSection()}
    </NextIntlClientProvider>,
  );

  expect(
    screen.getByRole('heading', { level: 1, name: en.HeroSection.title }),
  ).toBeVisible();
  expect(
    screen.getByRole('link', { name: en.HeroSection.shop }),
  ).toHaveAttribute('href', '/store');
  expect(
    screen.getByRole('link', { name: en.HeroSection.book }),
  ).toHaveAttribute('href', '/therapeutic-appointments');
});

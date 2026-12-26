import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';

import HomePage, { generateMetadata } from './page';

vi.mock('next-intl/server', () => ({
  getLocale: () => Promise.resolve('es'),
}));

vi.mock('@/i18n/navigation', () => ({
  getPathname: ({ locale, href }: { locale: string; href: string }) =>
    `/${locale}${href}`,
}));

vi.mock('./components/hero-section', () => ({
  HeroSection: () => <h1>Hero</h1>,
}));
vi.mock('./components/features-section', () => ({
  FeaturesSection: () => <h2>Features</h2>,
}));
vi.mock('./components/cta-section', () => ({
  CTASection: () => <h2>Call to action</h2>,
}));

afterEach(cleanup);

describe('HomePage', () => {
  test('introduces the shop, then its features and the call to action', () => {
    render(<HomePage />);

    expect(
      screen.getAllByRole('heading').map((heading) => heading.textContent),
    ).toEqual(['Hero', 'Features', 'Call to action']);
  });

  test('tells search engines which address belongs to each language', async () => {
    expect(await generateMetadata()).toEqual({
      alternates: {
        canonical: 'https://www.breathecoherence.com/es/',
        languages: {
          en: 'https://www.breathecoherence.com/en/',
          es: 'https://www.breathecoherence.com/es/',
          'x-default': 'https://www.breathecoherence.com/en/',
        },
      },
    });
  });
});

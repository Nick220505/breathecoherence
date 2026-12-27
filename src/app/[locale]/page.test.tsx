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

vi.mock('./components/home/hero-section', () => ({
  HeroSection: () => <h1>Hero</h1>,
}));
vi.mock('./components/home/collections-section', () => ({
  CollectionsSection: () => <h2>Collections</h2>,
}));
vi.mock('./components/home/featured-products', () => ({
  FeaturedProducts: () => <h2>Featured</h2>,
}));
vi.mock('./components/home/custom-blend-section', () => ({
  CustomBlendSection: () => <h2>Blend</h2>,
}));
vi.mock('./components/home/appointments-section', () => ({
  AppointmentsSection: () => <h2>Appointments</h2>,
}));

afterEach(cleanup);

describe('HomePage', () => {
  test('introduces the shop, then its products, the blends and the appointments', () => {
    render(<HomePage />);

    expect(
      screen.getAllByRole('heading').map((heading) => heading.textContent),
    ).toEqual(['Hero', 'Collections', 'Featured', 'Blend', 'Appointments']);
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

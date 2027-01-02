import { cleanup, render, screen } from '@testing-library/react';
import { createTranslator } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import en from '@/messages/en.json';

import { Footer } from './footer';

vi.mock('next-intl/server', () => ({
  getLocale: () => Promise.resolve('en'),
  getTranslations: (namespace: 'Footer') =>
    Promise.resolve(
      createTranslator({ locale: 'en', messages: en, namespace }),
    ),
}));
vi.mock('@/lib/current-year', () => ({
  getCurrentYear: () => Promise.resolve(2027),
}));
vi.mock('@/i18n/navigation', () => ({
  Link: ({
    children,
    href,
    ...props
  }: Omit<React.ComponentProps<'a'>, 'href'> & { href: unknown }) => (
    <a {...props} href={typeof href === 'string' ? href : JSON.stringify(href)}>
      {children}
    </a>
  ),
}));

const getHref = (name: string) =>
  screen.getByRole('link', { name }).getAttribute('href');

afterEach(cleanup);

describe('Footer', () => {
  test('shows the year and leads back to the start', async () => {
    render(await Footer());

    expect(screen.getByText(/2027 Breathe Coherence\./)).toBeVisible();
    expect(getHref('Breathe Coherence')).toBe('/');
  });

  test('links to the privacy page', async () => {
    render(await Footer());

    expect(getHref('Privacy')).toBe('/privacy');
  });

  test('links to the categories by a value that survives a rename', async () => {
    render(await Footer());

    expect(getHref('Sacred geometry')).toContain('sacred-geometry');
    expect(getHref('Flower essences')).toContain('flower-essence');
  });

  test('links to the other parts of the shop', async () => {
    render(await Footer());

    expect(getHref('Custom blend')).toBe('/store/custom-blend');
    expect(getHref('About flower essences')).toBe('/store/flower-essences');
    expect(getHref('Appointments')).toBe('/therapeutic-appointments');
    expect(getHref('My orders')).toBe('/account/orders');
  });
});

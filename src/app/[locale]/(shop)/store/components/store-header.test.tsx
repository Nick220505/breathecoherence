import { cleanup, render, screen } from '@testing-library/react';
import { createTranslator } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import type { LocalizedCategory } from '@/features/categories/types';
import en from '@/messages/en.json';

import { StoreHeader } from './store-header';

vi.mock('next-intl/server', () => ({
  getLocale: () => Promise.resolve('en'),
  getTranslations: (namespace: 'StoreHeader') =>
    Promise.resolve(
      createTranslator({ locale: 'en', messages: en, namespace }),
    ),
}));
vi.mock('@/i18n/navigation', () => ({
  Link: ({
    href,
    children,
    ...props
  }: Omit<React.ComponentProps<'a'>, 'href'> & { href: unknown }) => (
    <a {...props} href={typeof href === 'string' ? href : JSON.stringify(href)}>
      {children}
    </a>
  ),
}));

const category: LocalizedCategory = {
  id: 'category-1',
  name: 'Flower Essence',
  defaultName: 'Flower Essence',
  description: 'Drops made from flowers',
  slug: 'flower-essence',
  createdAt: new Date('2026-01-01'),
  updatedAt: new Date('2026-01-01'),
};

const getCurrentTab = () =>
  screen
    .getAllByRole('link')
    .filter((link) => link.getAttribute('aria-current') === 'page')
    .map(({ textContent }) => textContent);

afterEach(cleanup);

describe('StoreHeader', () => {
  test('presents the whole store with a link to each category', async () => {
    render(await StoreHeader({ categories: [category] }));

    expect(
      screen.getByRole('heading', { level: 1, name: 'Store' }),
    ).toBeVisible();
    expect(screen.getByText(en.StoreHeader.subtitle)).toBeVisible();
    expect(
      screen.getByRole('link', { name: 'Flower Essence' }).getAttribute('href'),
    ).toContain('flower-essence');
    expect(getCurrentTab()).toEqual(['All']);
  });

  test('presents the open category', async () => {
    render(await StoreHeader({ categories: [category], category }));

    expect(
      screen.getByRole('heading', { level: 1, name: 'Flower Essence' }),
    ).toBeVisible();
    expect(screen.getByText('Drops made from flowers')).toBeVisible();
    expect(getCurrentTab()).toEqual(['Flower Essence']);
  });
});

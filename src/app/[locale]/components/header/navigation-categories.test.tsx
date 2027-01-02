import { cleanup, render, screen, within } from '@testing-library/react';
import { createTranslator } from 'next-intl';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { categoryService } from '@/features/categories/service';
import type { LocalizedCategory } from '@/features/categories/types';
import en from '@/messages/en.json';

import { NavigationCategories } from './navigation-categories';

const { mockSearchParams } = vi.hoisted(() => ({ mockSearchParams: vi.fn() }));

vi.mock('next/navigation', () => ({ useSearchParams: mockSearchParams }));

vi.mock('next-intl/server', () => ({
  getLocale: () => Promise.resolve('en'),
  getTranslations: (namespace: 'NavigationCategories') =>
    Promise.resolve(
      createTranslator({ locale: 'en', messages: en, namespace }),
    ),
}));

vi.mock('@/features/categories/service', () => ({
  categoryService: { getAllCached: vi.fn() },
}));

vi.mock('@/i18n/navigation', () => ({
  Link: ({
    href,
    children,
    ...props
  }: Omit<React.ComponentProps<'a'>, 'href'> & {
    href: { pathname: string; query: Record<string, string> };
  }) => (
    <a
      href={`${href.pathname}?${new URLSearchParams(href.query).toString()}`}
      {...props}
    >
      {children}
    </a>
  ),
}));

const dates = {
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
};

const flowerEssences: LocalizedCategory = {
  ...dates,
  description: 'Essences',
  id: 'essences',
  name: 'Flower Essences',
  defaultName: 'Flower Essence',
  slug: 'flower-essence',
};

const crystals: LocalizedCategory = {
  ...dates,
  description: 'Stones',
  id: 'crystals',
  name: 'Crystals',
  defaultName: 'Crystals',
  slug: null,
};

beforeEach(() => {
  mockSearchParams.mockReturnValue(new URLSearchParams());
  vi.mocked(categoryService.getAllCached).mockResolvedValue([
    flowerEssences,
    crystals,
  ]);
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('NavigationCategories', () => {
  test('links to every category', async () => {
    render(await NavigationCategories());

    const list = screen.getByRole('list', { name: 'Store categories' });
    expect(categoryService.getAllCached).toHaveBeenCalledWith('en');
    expect(
      within(list)
        .getAllByRole('link')
        .map((link) => [link.textContent, link.getAttribute('href')]),
    ).toEqual([
      ['Flower Essences', '/store?category=flower-essence'],
      ['Crystals', '/store?category=Crystals'],
    ]);
    expect(screen.queryByRole('link', { current: 'page' })).toBeNull();
  });

  test('marks only the category that is open', async () => {
    mockSearchParams.mockReturnValue(new URLSearchParams('category=Crystals'));
    render(await NavigationCategories());

    expect(screen.getByRole('link', { current: 'page' })).toHaveTextContent(
      'Crystals',
    );
  });
});

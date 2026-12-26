import { cleanup, render, screen } from '@testing-library/react';
import { createTranslator } from 'next-intl';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { categoryService } from '@/features/categories/service';
import type { LocalizedCategory } from '@/features/categories/types';
import en from '@/messages/en.json';

import { NavigationItems } from './navigation-items';

const { mockSearchParams, mockUsePathname } = vi.hoisted(() => ({
  mockSearchParams: vi.fn(),
  mockUsePathname: vi.fn(),
}));

vi.mock('next/navigation', () => ({ useSearchParams: mockSearchParams }));

vi.mock('next-intl/server', () => ({
  getLocale: () => Promise.resolve('en'),
  getTranslations: (namespace: 'NavigationItems') =>
    Promise.resolve(
      createTranslator({ locale: 'en', messages: en, namespace }),
    ),
}));

vi.mock('@/features/categories/service', () => ({
  categoryService: { getAllCached: vi.fn() },
}));

vi.mock('@/i18n/navigation', () => ({
  usePathname: mockUsePathname,
  Link: ({
    href,
    children,
    ...props
  }: Omit<React.ComponentProps<'a'>, 'href'> & {
    href: string | { pathname: string; query?: Record<string, string> };
  }) => (
    <a
      href={
        typeof href === 'string'
          ? href
          : `${href.pathname}?${new URLSearchParams(href.query).toString()}`
      }
      {...props}
    >
      {children}
    </a>
  ),
}));

vi.mock('./admin-dashboard-link', () => ({
  AdminDashboardLink: () => <a href="#dashboard">Dashboard</a>,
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
  mockUsePathname.mockReturnValue('/store');
  vi.mocked(categoryService.getAllCached).mockResolvedValue([
    flowerEssences,
    crystals,
  ]);
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('NavigationItems', () => {
  test('links to every category, the appointments and the dashboard', async () => {
    render(await NavigationItems());

    expect(categoryService.getAllCached).toHaveBeenCalledWith('en');
    expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual(
      ['Flower Essences', 'Crystals', 'Appointments', 'Dashboard'],
    );
    expect(screen.getByRole('link', { name: 'Appointments' })).toHaveAttribute(
      'href',
      expect.stringContaining('/therapeutic-appointments'),
    );
  });

  test('marks only the category that is open', async () => {
    render(await NavigationItems());
    const href = screen
      .getByRole('link', { name: 'Crystals' })
      .getAttribute('href');
    cleanup();

    mockSearchParams.mockReturnValue(
      new URLSearchParams(href?.split('?').at(1)),
    );
    render(await NavigationItems());

    expect(screen.getByRole('link', { current: 'page' })).toHaveTextContent(
      'Crystals',
    );
  });
});

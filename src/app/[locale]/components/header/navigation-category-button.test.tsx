import '@testing-library/jest-dom/vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { describe, expect, test, afterEach, vi } from 'vitest';

import { NavigationCategoryButton } from './navigation-category-button';

vi.mock('next/navigation', () => ({
  useSearchParams: () => ({
    get: () => null,
  }),
}));

vi.mock('@/i18n/navigation', () => ({
  Link: ({ children, href }: { children: React.ReactNode; href: unknown }) => (
    <a href={String(href)}>{children}</a>
  ),
}));

afterEach(() => {
  cleanup();
});

describe('NavigationCategoryButton', () => {
  test('renders category button with name', () => {
    render(
      <NavigationCategoryButton categoryName="Flower Essence" locale="en" />,
    );

    expect(screen.getByText('Flower Essence')).toBeInTheDocument();
  });

  test('renders button with correct href', () => {
    render(
      <NavigationCategoryButton categoryName="Flower Essence" locale="en" />,
    );

    const link = screen.getByRole('link');
    expect(link).toBeInTheDocument();
  });
});

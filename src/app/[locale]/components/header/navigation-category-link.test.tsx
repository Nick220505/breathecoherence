import { render, screen, cleanup } from '@testing-library/react';
import { describe, expect, test, afterEach, vi } from 'vitest';

import { NavigationCategoryLink } from './navigation-category-link';

vi.mock('next/navigation', () => ({
  useSearchParams: () => ({
    get: () => null,
  }),
}));

vi.mock('@/i18n/navigation', () => ({
  Link: ({ children, href }: { children: React.ReactNode; href: unknown }) => (
    <a href={JSON.stringify(href)}>{children}</a>
  ),
}));

afterEach(() => {
  cleanup();
});

describe('NavigationCategoryLink', () => {
  test('renders the name of the category', () => {
    render(
      <NavigationCategoryLink
        categoryKey="flower-essence"
        categoryName="Esencia floral"
        locale="es"
      />,
    );

    expect(screen.getByText('Esencia floral')).toBeInTheDocument();
  });

  test('links to the category in the store', () => {
    render(
      <NavigationCategoryLink
        categoryKey="flower-essence"
        categoryName="Esencia floral"
        locale="es"
      />,
    );

    expect(screen.getByRole('link')).toHaveAttribute(
      'href',
      JSON.stringify({
        pathname: '/store',
        query: { categoria: 'flower-essence' },
      }),
    );
  });
});

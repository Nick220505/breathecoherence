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
    <a href={JSON.stringify(href)}>{children}</a>
  ),
}));

afterEach(() => {
  cleanup();
});

describe('NavigationCategoryButton', () => {
  test('renders category button with name', () => {
    render(
      <NavigationCategoryButton
        categoryKey="flower-essence"
        categoryName="Esencia floral"
        locale="es"
      />,
    );

    expect(screen.getByText('Esencia floral')).toBeInTheDocument();
  });

  test('renders button with correct href', () => {
    render(
      <NavigationCategoryButton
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

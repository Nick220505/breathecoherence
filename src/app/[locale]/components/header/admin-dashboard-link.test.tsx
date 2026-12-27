import { render, screen, cleanup } from '@testing-library/react';
import { describe, expect, test, afterEach, vi } from 'vitest';

import { AdminDashboardLink } from './admin-dashboard-link';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

vi.mock('@/i18n/navigation', () => ({
  usePathname: () => '/dashboard/orders',
  Link: ({ children, ...props }: React.ComponentProps<'a'>) => (
    <a {...props}>{children}</a>
  ),
}));

vi.mock('@/lib/auth-client', () => ({
  authClient: {
    useSession: () => ({
      data: {
        user: {
          id: '1',
          email: 'admin@example.com',
          role: 'ADMIN',
        },
      },
    }),
  },
}));

afterEach(() => {
  cleanup();
});

describe('AdminDashboardLink', () => {
  test('renders dashboard link for admin users', () => {
    render(<AdminDashboardLink />);

    expect(screen.getByText('dashboard')).toBeInTheDocument();
  });

  test('is marked on every page of the dashboard', () => {
    render(<AdminDashboardLink />);

    expect(screen.getByRole('link', { current: 'page' })).toHaveAttribute(
      'href',
      '/dashboard',
    );
  });
});

import '@testing-library/jest-dom/vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { describe, expect, test, afterEach, vi } from 'vitest';

import { AdminDashboardLink } from './admin-dashboard-link';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

vi.mock('@/i18n/navigation', () => ({
  Link: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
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

  test('renders layout dashboard icon', () => {
    render(<AdminDashboardLink />);

    const link = screen.getByRole('link');
    expect(link).toBeInTheDocument();
  });
});

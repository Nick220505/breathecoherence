import { render, screen, cleanup } from '@testing-library/react';
import { describe, expect, test, afterEach, vi } from 'vitest';

import { SidebarNav } from './sidebar-nav';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

vi.mock('@/i18n/navigation', () => ({
  Link: ({ children, href, ...props }: React.ComponentProps<'a'>) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
  usePathname: () => '/dashboard',
}));

vi.mock('@/lib/auth-client', () => ({
  authClient: {
    useSession: () => ({
      data: { user: { role: 'USER' } },
    }),
  },
}));

vi.mock('@/lib/utils', () => ({
  cn: (...classes: (string | undefined)[]) => classes.filter(Boolean).join(' '),
}));

afterEach(() => {
  cleanup();
});

describe('SidebarNav', () => {
  test('renders navigation items', () => {
    render(<SidebarNav />);

    expect(screen.getByText('dashboard')).toBeInTheDocument();
    expect(screen.getByText('products')).toBeInTheDocument();
    expect(screen.getByText('categories')).toBeInTheDocument();
    expect(screen.getByText('orders')).toBeInTheDocument();
  });

  test('does not render users link for non-admin users', () => {
    render(<SidebarNav />);

    expect(screen.queryByText('users')).not.toBeInTheDocument();
  });

  test('marks only the page that is open', () => {
    render(<SidebarNav />);

    expect(
      screen
        .getAllByRole('link')
        .filter((link) => link.getAttribute('aria-current') === 'page')
        .map(({ textContent }) => textContent),
    ).toEqual(['dashboard']);
  });
});

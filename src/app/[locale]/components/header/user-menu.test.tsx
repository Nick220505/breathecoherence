import '@testing-library/jest-dom/vitest';
import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi, afterEach } from 'vitest';

import { UserMenu } from './user-menu';

const mockUseSession = vi.hoisted(() => vi.fn());

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

vi.mock('@/lib/auth-client', () => ({
  authClient: {
    useSession: mockUseSession,
    signOut: vi.fn(),
  },
}));

vi.mock('@/i18n/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    refresh: vi.fn(),
  }),
  Link: ({
    children,
    href,
    ...props
  }: Omit<React.ComponentProps<'a'>, 'href'> & {
    href: string | { pathname: string };
  }) => (
    <a href={typeof href === 'string' ? href : href.pathname} {...props}>
      {children}
    </a>
  ),
}));

describe('UserMenu', () => {
  afterEach(() => {
    cleanup();
  });

  test('shows a clearly labeled account link for signed-in users', async () => {
    mockUseSession.mockReturnValue({
      data: { user: { name: 'Test User', email: 'test@example.com' } },
    });
    const user = userEvent.setup();
    render(<UserMenu />);

    await user.click(screen.getByRole('button'));

    expect(
      await screen.findByRole('menuitem', { name: 'account' }),
    ).toHaveAttribute('href', '/account');
    expect(screen.getByText('orders')).toBeInTheDocument();
  });

  test('renders user menu button', () => {
    mockUseSession.mockReturnValue({ data: null });
    render(<UserMenu />);
    expect(screen.getByRole('button')).toBeInTheDocument();
  });
});

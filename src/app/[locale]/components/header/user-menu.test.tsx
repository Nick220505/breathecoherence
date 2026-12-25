import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { UserMenu } from './user-menu';

const { mockAssign, mockSignOut, mockUseSession } = vi.hoisted(() => ({
  mockAssign: vi.fn(),
  mockSignOut: vi.fn(),
  mockUseSession: vi.fn(),
}));

vi.stubGlobal('location', { assign: mockAssign });

vi.mock('sonner', () => ({ toast: { error: vi.fn() } }));

vi.mock('next-intl', () => ({
  useLocale: () => 'en',
  useTranslations: () => (key: string) => key,
}));

vi.mock('@/lib/auth-client', () => ({
  authClient: {
    useSession: mockUseSession,
    signOut: mockSignOut,
  },
}));

vi.mock('@/i18n/navigation', () => ({
  getPathname: ({ href, locale }: { href: string; locale: string }) =>
    `/${locale}${href}`,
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
    vi.clearAllMocks();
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

  test.each([
    { option: 'orders', path: '/account/orders', signedIn: true },
    { option: 'login', path: '/login', signedIn: false },
    { option: 'register', path: '/register', signedIn: false },
  ])(
    'closes the menu and follows $option with the keyboard',
    async ({ option, path, signedIn }) => {
      mockUseSession.mockReturnValue({
        data: signedIn ? { user: { name: 'Test User' } } : null,
      });
      const user = userEvent.setup();
      render(<UserMenu />);
      await user.click(screen.getByRole('button'));
      const link = await screen.findByRole('menuitem', { name: option });
      const handleClick = vi.fn((event: Event) => event.preventDefault());
      link.addEventListener('click', handleClick);

      expect(link).toHaveAttribute('href', path);
      link.focus();
      await user.keyboard('{Enter}');

      expect(handleClick).toHaveBeenCalledOnce();
    },
  );

  test.each([
    { option: 'orders', signedIn: true },
    { option: 'login', signedIn: false },
    { option: 'register', signedIn: false },
  ])('closes after choosing $option', async ({ option, signedIn }) => {
    mockUseSession.mockReturnValue({
      data: signedIn ? { user: { name: 'Test User' } } : null,
    });
    const user = userEvent.setup();
    render(<UserMenu />);

    await user.click(screen.getByRole('button'));
    await user.click(await screen.findByText(option));

    await waitFor(() =>
      expect(screen.queryByRole('menu')).not.toBeInTheDocument(),
    );
  });

  test('invites visitors without a session to sign in', () => {
    mockUseSession.mockReturnValue({ data: null });
    render(<UserMenu />);

    expect(
      screen.getByRole('button', { name: 'openGuest' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('U')).not.toBeInTheDocument();
  });

  test('is a single stop for the keyboard and says whether it is open', async () => {
    mockUseSession.mockReturnValue({ data: { user: { name: 'Test User' } } });
    const user = userEvent.setup();
    const { container } = render(<UserMenu />);

    const menuButton = screen.getByRole('button', { name: 'open' });
    expect(container.querySelectorAll('button, a, [tabindex]')).toHaveLength(1);
    expect(menuButton).toHaveAttribute('aria-expanded', 'false');

    await user.click(menuButton);

    await waitFor(() =>
      expect(menuButton).toHaveAttribute('aria-expanded', 'true'),
    );
  });

  test('loads the home page again after signing out', async () => {
    mockUseSession.mockReturnValue({ data: { user: { name: 'Test User' } } });
    mockSignOut.mockResolvedValue({ data: { success: true }, error: null });
    const user = userEvent.setup();
    render(<UserMenu />);

    await user.click(screen.getByRole('button'));
    await user.click(await screen.findByRole('menuitem', { name: 'signout' }));

    await waitFor(() => expect(mockAssign).toHaveBeenCalledWith('/en/'));
    expect(toast.error).not.toHaveBeenCalled();
  });

  test.each([
    [
      'the server returns an error',
      () => mockSignOut.mockResolvedValue({ error: { status: 500 } }),
    ],
    [
      'the network is down',
      () => mockSignOut.mockRejectedValue(new Error('Failed to fetch')),
    ],
  ])('says that the session is still open when %s', async (_reason, fail) => {
    mockUseSession.mockReturnValue({ data: { user: { name: 'Test User' } } });
    fail();
    const user = userEvent.setup();
    render(<UserMenu />);

    await user.click(screen.getByRole('button'));
    await user.click(await screen.findByRole('menuitem', { name: 'signout' }));

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith('signoutError'),
    );
    expect(mockAssign).not.toHaveBeenCalled();
  });
});

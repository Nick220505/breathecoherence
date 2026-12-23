import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { SessionRefresher } from './session-refresher';

const { mockRefetch, mockRefresh, mockUsePathname, mockUseSession } =
  vi.hoisted(() => ({
    mockRefetch: vi.fn(),
    mockRefresh: vi.fn(),
    mockUsePathname: vi.fn(),
    mockUseSession: vi.fn(),
  }));

const router = { refresh: mockRefresh };

vi.mock('@/i18n/navigation', () => ({
  usePathname: mockUsePathname,
  useRouter: () => router,
}));

vi.mock('@/lib/auth-client', () => ({
  authClient: { useSession: mockUseSession },
}));

const mockRole = (role?: string) =>
  mockUseSession.mockReturnValue({
    data: role ? { user: { role } } : null,
    refetch: mockRefetch,
  });

describe('SessionRefresher', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  test('reads the session again on every navigation', () => {
    mockRole('EMPLOYEE');
    mockUsePathname.mockReturnValue('/');
    const { rerender } = render(<SessionRefresher />);
    rerender(<SessionRefresher />);
    expect(mockRefetch).toHaveBeenCalledTimes(1);

    mockUsePathname.mockReturnValue('/store');
    rerender(<SessionRefresher />);
    expect(mockRefetch).toHaveBeenCalledTimes(2);
  });

  test.each([['USER'], [undefined]])(
    'refreshes the open page when the role changes to %s',
    (role) => {
      mockUsePathname.mockReturnValue('/dashboard');
      mockRole('EMPLOYEE');
      const { rerender } = render(<SessionRefresher />);
      expect(mockRefresh).not.toHaveBeenCalled();

      mockRole(role);
      rerender(<SessionRefresher />);
      expect(mockRefresh).toHaveBeenCalledTimes(1);
    },
  );

  test('does not refresh the page when the first session arrives', () => {
    mockUsePathname.mockReturnValue('/');
    mockRole();
    const { rerender } = render(<SessionRefresher />);

    mockRole('USER');
    rerender(<SessionRefresher />);
    expect(mockRefresh).not.toHaveBeenCalled();
  });
});

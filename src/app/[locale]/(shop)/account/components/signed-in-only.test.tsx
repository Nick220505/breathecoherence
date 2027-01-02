import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { SignedInOnly } from './signed-in-only';

const { mockGetSession, mockRedirect } = vi.hoisted(() => ({
  mockGetSession: vi.fn(),
  mockRedirect: vi.fn(),
}));

vi.mock('next-intl/server', () => ({ getLocale: () => Promise.resolve('es') }));
vi.mock('@/i18n/navigation', () => ({ redirect: mockRedirect }));
vi.mock('@/features/auth/service', () => ({
  authService: { getSession: mockGetSession },
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('SignedInOnly', () => {
  test('shows the account to its owner', async () => {
    mockGetSession.mockResolvedValue({ user: { id: 'user-1', role: 'USER' } });

    render(await SignedInOnly({ children: <p>my orders</p> }));

    expect(screen.getByText('my orders')).toBeVisible();
    expect(mockRedirect).not.toHaveBeenCalled();
  });

  test('sends a visitor to sign in, in the language of the page', async () => {
    mockGetSession.mockResolvedValue(null);

    render(await SignedInOnly({ children: <p>my orders</p> }));

    expect(mockRedirect).toHaveBeenCalledWith({ href: '/login', locale: 'es' });
    expect(screen.queryByText('my orders')).not.toBeInTheDocument();
  });
});

import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';

import AuthLayout, { metadata } from './layout';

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

describe('AuthLayout', () => {
  test('shows the form to a visitor', async () => {
    mockGetSession.mockResolvedValue(null);

    render(await AuthLayout({ children: <p>sign-in form</p> }));

    expect(screen.getByText('sign-in form')).toBeVisible();
    expect(mockRedirect).not.toHaveBeenCalled();
  });

  test('sends a person who already signed in to the home page in their language', async () => {
    mockGetSession.mockResolvedValue({ user: { id: 'user-1', role: 'USER' } });

    render(await AuthLayout({ children: <p>sign-in form</p> }));

    expect(mockRedirect).toHaveBeenCalledWith({ href: '/', locale: 'es' });
    expect(screen.queryByText('sign-in form')).not.toBeInTheDocument();
  });

  test('stays out of the search engines', () => {
    expect(metadata.robots).toEqual({ index: false });
  });
});

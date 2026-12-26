import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { SignedInRedirect } from './signed-in-redirect';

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

describe('SignedInRedirect', () => {
  test('leaves a visitor on the page', async () => {
    mockGetSession.mockResolvedValue(null);

    const { container } = render(await SignedInRedirect());

    expect(container).toBeEmptyDOMElement();
    expect(mockRedirect).not.toHaveBeenCalled();
  });

  test('sends a person who already signed in to the home page in their language', async () => {
    mockGetSession.mockResolvedValue({ user: { id: 'user-1', role: 'USER' } });

    render(await SignedInRedirect());

    expect(mockRedirect).toHaveBeenCalledWith({ href: '/', locale: 'es' });
  });
});

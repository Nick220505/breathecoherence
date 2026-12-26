import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { LocaleSaver } from './locale-saver';

const { mockUpdateUser, mockUseLocale, mockUseSession } = vi.hoisted(() => ({
  mockUpdateUser: vi.fn(),
  mockUseLocale: vi.fn(),
  mockUseSession: vi.fn(),
}));

vi.mock('next-intl', () => ({ useLocale: mockUseLocale }));

vi.mock('@/lib/auth-client', () => ({
  authClient: { updateUser: mockUpdateUser, useSession: mockUseSession },
}));

const setSavedLocale = (locale: string | null) =>
  mockUseSession.mockReturnValue({ data: { user: { id: 'user-1', locale } } });

describe('LocaleSaver', () => {
  beforeEach(() => {
    mockUseLocale.mockReturnValue('en');
    mockUpdateUser.mockResolvedValue({ error: null });
    setSavedLocale('en');
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.resetAllMocks();
  });

  test('saves the language when it changes', () => {
    const { rerender } = render(<LocaleSaver />);
    expect(mockUpdateUser).not.toHaveBeenCalled();

    mockUseLocale.mockReturnValue('es');
    rerender(<LocaleSaver />);

    expect(mockUpdateUser).toHaveBeenCalledExactlyOnceWith({ locale: 'es' });
  });

  test('saves the language of an account that has none', () => {
    setSavedLocale(null);
    render(<LocaleSaver />);

    expect(mockUpdateUser).toHaveBeenCalledExactlyOnceWith({ locale: 'en' });
  });

  test('does not compete with another tab that uses another language', () => {
    const { rerender } = render(<LocaleSaver />);

    setSavedLocale('es');
    rerender(<LocaleSaver />);

    expect(mockUpdateUser).not.toHaveBeenCalled();
  });

  test('sends nothing for a visitor', () => {
    mockUseSession.mockReturnValue({ data: null });
    render(<LocaleSaver />);

    expect(mockUpdateUser).not.toHaveBeenCalled();
  });

  test.each([
    {
      failure: 'the server rejects it',
      answer: () => Promise.resolve({ error: { code: 'ANY' } }),
    },
    {
      failure: 'the server cannot be reached',
      answer: () => Promise.reject(new Error('offline')),
    },
  ])('logs the error when $failure', async ({ answer }) => {
    const logError = vi.spyOn(console, 'error').mockImplementation(() => {});
    setSavedLocale(null);
    mockUpdateUser.mockImplementation(answer);
    render(<LocaleSaver />);

    await vi.waitFor(() =>
      expect(logError).toHaveBeenCalledWith(
        'Error saving the language:',
        expect.anything(),
      ),
    );
  });
});

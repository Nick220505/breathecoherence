import { cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { LocaleSaver } from './locale-saver';

const { mockUseLocale, mockUseSession } = vi.hoisted(() => ({
  mockUseLocale: vi.fn(),
  mockUseSession: vi.fn(),
}));

vi.mock('next-intl', () => ({ useLocale: mockUseLocale }));

vi.mock('@/lib/auth-client', () => ({
  authClient: { useSession: mockUseSession },
}));

describe('LocaleSaver', () => {
  beforeEach(() => {
    mockUseLocale.mockReturnValue('en');
    mockUseSession.mockReturnValue({ data: { user: { id: 'user-1' } } });
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response(null, { status: 204 })),
    );
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.resetAllMocks();
  });

  test('saves the language once and again when it changes', async () => {
    const { rerender } = render(<LocaleSaver />);
    rerender(<LocaleSaver />);
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));

    mockUseLocale.mockReturnValue('es');
    rerender(<LocaleSaver />);

    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
    expect(fetch).toHaveBeenLastCalledWith(
      '/api/account/locale',
      expect.objectContaining({
        method: 'PUT',
        body: JSON.stringify({ locale: 'es' }),
      }),
    );
  });

  test('sends nothing for a visitor', () => {
    mockUseSession.mockReturnValue({ data: null });
    render(<LocaleSaver />);

    expect(fetch).not.toHaveBeenCalled();
  });
});

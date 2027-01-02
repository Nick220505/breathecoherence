import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import messages from '@/messages/en.json';

import { DeleteAccount } from './delete-account';

const { mockSignOut } = vi.hoisted(() => ({ mockSignOut: vi.fn() }));

vi.mock('@/lib/auth-client', () => ({ authClient: { signOut: mockSignOut } }));
vi.mock('@/i18n/navigation', () => ({
  getPathname: ({ locale }: { locale: string }) => `/${locale}`,
}));

const mockFetch = vi.fn<typeof fetch>();
const mockAssign = vi.fn();

const openDialog = async () => {
  const user = userEvent.setup();
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <DeleteAccount />
    </NextIntlClientProvider>,
  );
  await user.click(screen.getByRole('button', { name: 'Delete account' }));
  await screen.findByRole('dialog');
  return user;
};

const submitPassword = async () => {
  const user = await openDialog();
  await user.type(screen.getByLabelText('Password'), 'my-password{Enter}');
  return user;
};

describe('DeleteAccount', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', mockFetch);
    vi.stubGlobal('location', { ...window.location, assign: mockAssign });
    mockSignOut.mockResolvedValue({ error: null });
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.resetAllMocks();
  });

  test('deletes the account and leaves', async () => {
    mockFetch.mockResolvedValue(new Response(null, { status: 204 }));

    await submitPassword();

    await waitFor(() => expect(mockAssign).toHaveBeenCalledWith('/en'));
    expect(mockFetch).toHaveBeenCalledExactlyOnceWith(
      '/api/account-deletion',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ password: 'my-password' }),
      }),
    );
    expect(mockSignOut).toHaveBeenCalledOnce();
  });

  test('leaves even when the browser could not sign out', async () => {
    mockFetch.mockResolvedValue(new Response(null, { status: 204 }));
    mockSignOut.mockRejectedValue(new Error('offline'));

    await submitPassword();

    await waitFor(() => expect(mockAssign).toHaveBeenCalledWith('/en'));
  });

  test('needs the password', async () => {
    const user = await openDialog();

    await user.click(screen.getByRole('button', { name: 'Delete account' }));

    expect(await screen.findByText('Enter your password.')).toBeVisible();
    expect(mockFetch).not.toHaveBeenCalled();
  });

  test.each([
    ['IncorrectPasswordError', 'Your password is incorrect.'],
    ['UserHasOpenOrdersError', /^You have an order or a return in progress/],
    ['UserHasUpcomingAppointmentsError', /^You have an upcoming appointment/],
    [undefined, /^We could not delete your account/],
  ])('explains %s and stays', async (errorCode, message) => {
    mockFetch.mockResolvedValue(
      Response.json({ error: 'No', errorCode }, { status: 409 }),
    );

    await submitPassword();

    expect(await screen.findByText(message)).toBeVisible();
    expect(mockSignOut).not.toHaveBeenCalled();
    expect(mockAssign).not.toHaveBeenCalled();
  });

  test('explains that the request failed', async () => {
    mockFetch.mockRejectedValue(new Error('offline'));

    await submitPassword();

    expect(
      await screen.findByText(/^We could not delete your account/),
    ).toBeVisible();
  });
});

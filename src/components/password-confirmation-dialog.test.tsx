import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import messages from '@/messages/en.json';

import { PasswordConfirmationDialog } from './password-confirmation-dialog';
import { usePasswordConfirmation } from './use-password-confirmation';

const mockFetch = vi.fn<typeof fetch>();
const onAnswer = vi.fn();
const onOuterSubmit = vi.fn();

const passwordNeeded = () =>
  Response.json(
    { error: 'Confirm', errorCode: 'PasswordConfirmationRequiredError' },
    { status: 403 },
  );
const noContent = () => new Response(null, { status: 204 });

const Refund = () => {
  const { fetchConfirmed, passwordDialog } = usePasswordConfirmation();

  const sendRefund = async () => {
    const { status } = await fetchConfirmed('/api/refund', { method: 'PATCH' });
    onAnswer(status);
  };

  return (
    <Dialog open>
      <DialogContent>
        <DialogTitle>Order</DialogTitle>
        <form onSubmit={onOuterSubmit}>
          <button type="button" onClick={sendRefund}>
            Refund
          </button>
          <PasswordConfirmationDialog {...passwordDialog} />
        </form>
      </DialogContent>
    </Dialog>
  );
};

const startRefund = async () => {
  const user = userEvent.setup();
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <Refund />
    </NextIntlClientProvider>,
  );
  await user.click(screen.getByRole('button', { name: 'Refund' }));
  return user;
};

const getPassword = () => screen.findByLabelText('Password');

describe('PasswordConfirmationDialog', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', mockFetch);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.resetAllMocks();
  });

  test('does not ask for the password when the change was accepted', async () => {
    mockFetch.mockResolvedValueOnce(Response.json({}));

    await startRefund();

    await waitFor(() => expect(onAnswer).toHaveBeenCalledWith(200));
    expect(screen.queryByText('Confirm that it is you')).toBeNull();
  });

  test('does not ask for it when the change is forbidden for another reason', async () => {
    mockFetch.mockResolvedValueOnce(
      Response.json({ error: 'Insufficient permissions' }, { status: 403 }),
    );

    await startRefund();

    await waitFor(() => expect(onAnswer).toHaveBeenCalledWith(403));
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  test('sends the change again after a correct password', async () => {
    mockFetch
      .mockResolvedValueOnce(passwordNeeded())
      .mockResolvedValueOnce(
        Response.json(
          { error: 'Wrong', errorCode: 'IncorrectPasswordError' },
          { status: 400 },
        ),
      )
      .mockResolvedValueOnce(noContent())
      .mockResolvedValueOnce(Response.json({}));

    const user = await startRefund();
    await user.type(await getPassword(), 'wrong{Enter}');
    expect(
      await screen.findByText('Your password is incorrect.'),
    ).toBeInTheDocument();
    await user.clear(await getPassword());
    await user.type(await getPassword(), 'right{Enter}');

    await waitFor(() => expect(onAnswer).toHaveBeenCalledWith(200));
    expect(mockFetch.mock.calls.map(([url]) => url)).toEqual([
      '/api/refund',
      '/api/password-confirmation',
      '/api/password-confirmation',
      '/api/refund',
    ]);
    expect(onOuterSubmit).not.toHaveBeenCalled();
  });

  test('does not send the change when the person cancels', async () => {
    mockFetch.mockResolvedValueOnce(passwordNeeded());

    const user = await startRefund();
    await getPassword();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(onAnswer).toHaveBeenCalledWith(403));
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  test.each([
    [
      () =>
        Promise.resolve(
          Response.json(
            { error: 'Many', errorCode: 'TooManyRequestsError' },
            { status: 429 },
          ),
        ),
      /^Too many attempts/,
    ],
    [() => Promise.reject(new Error('offline')), /^We could not check/],
  ])('explains why the password was not checked', async (answer, message) => {
    mockFetch.mockResolvedValueOnce(passwordNeeded());
    mockFetch.mockImplementationOnce(answer);

    const user = await startRefund();
    await user.type(await getPassword(), 'password{Enter}');

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(onAnswer).not.toHaveBeenCalled();
  });
});

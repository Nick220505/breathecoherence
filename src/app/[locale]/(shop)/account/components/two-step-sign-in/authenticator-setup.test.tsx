import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import en from '@/messages/en.json';

import { AuthenticatorSetup } from './authenticator-setup';

const { mockVerifyTotp } = vi.hoisted(() => ({ mockVerifyTotp: vi.fn() }));

vi.mock('@/lib/auth-client', () => ({
  authClient: { twoFactor: { verifyTotp: mockVerifyTotp } },
}));

const renderSetup = () => {
  const onVerified = vi.fn();
  const onCancel = vi.fn();
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      <AuthenticatorSetup
        authenticatorUri="otpauth://totp/Store:ana?secret=ABCDEF&issuer=Store"
        onVerified={onVerified}
        onCancel={onCancel}
      />
    </NextIntlClientProvider>,
  );
  return { onVerified, onCancel, user: userEvent.setup() };
};

const submit = () => screen.getByRole('button', { name: 'Turn on' });

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe('AuthenticatorSetup', () => {
  test('offers the image and the key to type by hand', () => {
    renderSetup();

    expect(
      screen.getByRole('img', { name: 'QR code for the authenticator app' }),
    ).toBeInTheDocument();
    expect(screen.getByText('ABCDEF')).toBeVisible();
  });

  test('finishes when the code of the app is correct', async () => {
    mockVerifyTotp.mockResolvedValue({ error: null });
    const { onVerified, user } = renderSetup();

    await user.type(screen.getByLabelText('Code shown by the app'), '123456');
    await user.click(submit());

    await waitFor(() => expect(onVerified).toHaveBeenCalledOnce());
    expect(mockVerifyTotp).toHaveBeenCalledExactlyOnceWith({ code: '123456' });
  });

  test('asks for the code before it sends anything', async () => {
    const { user } = renderSetup();

    await user.click(submit());

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Enter the code.',
    );
    expect(mockVerifyTotp).not.toHaveBeenCalled();
  });

  test.each([
    {
      problem: 'the code is wrong',
      answer: () => Promise.resolve({ error: { code: 'INVALID_CODE' } }),
      message: en.AuthenticatorSetup.errors.INVALID_CODE,
    },
    {
      problem: 'the server answers with an error without a text',
      answer: () => Promise.resolve({ error: { code: 'SOMETHING_NEW' } }),
      message: en.AuthenticatorSetup.error,
    },
    {
      problem: 'there is no connection',
      answer: () => Promise.reject(new TypeError('Failed to fetch')),
      message: en.AuthenticatorSetup.error,
    },
  ])('connects the message to the code when $problem', async (failure) => {
    mockVerifyTotp.mockImplementation(failure.answer);
    const { onVerified, user } = renderSetup();
    const code = screen.getByLabelText('Code shown by the app');

    await user.type(code, '000000');
    await user.click(submit());

    await waitFor(() =>
      expect(code).toHaveAccessibleDescription(failure.message),
    );
    expect(code).toBeInvalid();
    expect(submit()).toBeEnabled();
    expect(onVerified).not.toHaveBeenCalled();
  });

  test('cannot be sent twice or left while the code is checked', async () => {
    const answer = Promise.withResolvers<{ error: null }>();
    mockVerifyTotp.mockReturnValue(answer.promise);
    const { onVerified, user } = renderSetup();

    await user.type(screen.getByLabelText('Code shown by the app'), '123456');
    await user.click(submit());

    expect(
      await screen.findByRole('button', { name: 'Checking' }),
    ).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    expect(screen.getByLabelText('Code shown by the app')).toBeDisabled();

    answer.resolve({ error: null });
    await waitFor(() => expect(onVerified).toHaveBeenCalledOnce());
  });

  test('can be left without a code', async () => {
    const { onCancel, user } = renderSetup();

    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(onCancel).toHaveBeenCalledOnce();
    expect(mockVerifyTotp).not.toHaveBeenCalled();
  });
});

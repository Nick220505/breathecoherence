import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import en from '@/messages/en.json';

import { PasskeySignIn } from './passkey-sign-in';

const { mockSignIn, mockPush } = vi.hoisted(() => ({
  mockSignIn: vi.fn(),
  mockPush: vi.fn(),
}));

vi.mock('@/lib/auth-client', () => ({
  authClient: { signIn: { passkey: mockSignIn } },
}));
vi.mock('@/i18n/navigation', () => ({
  useRouter: () => ({ push: mockPush, refresh: vi.fn() }),
}));

const signIn = async () => {
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      <PasskeySignIn />
    </NextIntlClientProvider>,
  );
  await userEvent
    .setup()
    .click(screen.getByRole('button', { name: 'Staff: use a passkey' }));
};

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe('PasskeySignIn', () => {
  test('opens the store after a correct passkey', async () => {
    mockSignIn.mockResolvedValue({ data: {}, error: null });

    await signIn();

    expect(mockPush).toHaveBeenCalledWith('/');
  });

  test.each([
    {
      answer: () =>
        Promise.resolve({ data: null, error: { code: 'BANNED_USER' } }),
      message: 'This account is suspended.',
    },
    {
      answer: () =>
        Promise.resolve({ data: null, error: { code: 'AUTH_CANCELLED' } }),
      message: /^We could not sign you in with a passkey/,
    },
    {
      answer: () => Promise.resolve({ data: null, error: { status: 500 } }),
      message: /^We could not sign you in with a passkey/,
    },
    {
      answer: () => Promise.reject(new TypeError('Failed to fetch')),
      message: /^We could not sign you in with a passkey/,
    },
  ])('explains why it did not work: $message', async ({ answer, message }) => {
    mockSignIn.mockImplementation(answer);

    await signIn();

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(mockPush).not.toHaveBeenCalled();
  });
});

import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { toast } from 'sonner';
import { afterEach, describe, expect, test, vi } from 'vitest';

import type { SavedPasskey } from '@/features/auth/types';
import en from '@/messages/en.json';

import { Passkeys } from '.';

const { mockAdd, mockDelete, mockRefresh } = vi.hoisted(() => ({
  mockAdd: vi.fn(),
  mockDelete: vi.fn(),
  mockRefresh: vi.fn(),
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/i18n/navigation', () => ({
  useRouter: () => ({ refresh: mockRefresh }),
}));
vi.mock('@/lib/auth-client', () => ({
  authClient: { passkey: { addPasskey: mockAdd, deletePasskey: mockDelete } },
}));

const renderPasskeys = (passkeys: SavedPasskey[] = []) =>
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      <Passkeys passkeys={passkeys} />
    </NextIntlClientProvider>,
  );

const addPasskey = async () => {
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'Add a passkey' }));
};

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe('Passkeys', () => {
  test('lists each passkey with its name and its date', () => {
    renderPasskeys([
      {
        id: 'one',
        name: 'Windows Hello',
        createdAt: new Date('2026-12-28T15:00:00Z'),
      },
      { id: 'two' },
    ]);

    expect(screen.getByText('Windows Hello')).toBeInTheDocument();
    expect(screen.getByText('Added on Dec 28, 2026')).toBeInTheDocument();
    expect(screen.getByText('Passkey')).toBeInTheDocument();
  });

  test('adds one and reads the list again', async () => {
    mockAdd.mockResolvedValue({ data: {}, error: null });
    renderPasskeys();
    expect(screen.getByText('You have no passkeys yet.')).toBeInTheDocument();

    await addPasskey();

    expect(toast.success).toHaveBeenCalledOnce();
    expect(mockRefresh).toHaveBeenCalledOnce();
  });

  test.each([
    {
      failure: { code: 'ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED' },
      message: 'This device already has a passkey for your account.',
    },
    {
      failure: { code: 'AUTH_CANCELLED' },
      message: 'The passkey was not saved. Please try again.',
    },
    {
      failure: { status: 500 },
      message: 'The passkey was not saved. Please try again.',
    },
  ])('explains the failure $failure', async ({ failure, message }) => {
    mockAdd.mockResolvedValue({ data: null, error: failure });
    renderPasskeys();

    await addPasskey();

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(mockRefresh).not.toHaveBeenCalled();
  });

  test('explains that the connection failed', async () => {
    mockAdd.mockRejectedValue(new TypeError('Failed to fetch'));
    renderPasskeys();

    await addPasskey();

    expect(
      await screen.findByText('The passkey was not saved. Please try again.'),
    ).toBeInTheDocument();
  });
});

describe('RemovePasskey', () => {
  const removePasskey = async () => {
    const user = userEvent.setup();
    renderPasskeys([{ id: 'one', name: 'Windows Hello' }]);
    await user.click(
      screen.getByRole('button', { name: 'Remove Windows Hello' }),
    );
    await user.click(await screen.findByRole('button', { name: 'Delete' }));
  };

  test('removes it after the confirmation', async () => {
    mockDelete.mockResolvedValue({ data: { status: true }, error: null });

    await removePasskey();

    expect(mockDelete).toHaveBeenCalledWith({ id: 'one' });
    expect(toast.success).toHaveBeenCalledOnce();
    expect(mockRefresh).toHaveBeenCalledOnce();
  });

  test.each([
    () => Promise.resolve({ data: null, error: { status: 500 } }),
    () => Promise.reject(new TypeError('Failed to fetch')),
  ])('says that it was not removed', async (answer) => {
    mockDelete.mockImplementation(answer);

    await removePasskey();

    expect(toast.error).toHaveBeenCalledWith(
      'The passkey was not removed. Please try again.',
    );
    expect(mockRefresh).not.toHaveBeenCalled();
  });
});

import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import en from '@/messages/en.json';

import { CurrentPasswordForm } from './current-password-form';

const renderForm = (
  onConfirm: (password: string) => Promise<string | undefined>,
) => {
  const onCancel = vi.fn();
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      <CurrentPasswordForm
        hint="You need it to turn this off"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />
    </NextIntlClientProvider>,
  );
  return { onCancel, user: userEvent.setup() };
};

const getPassword = () => screen.getByLabelText('Current password');

afterEach(() => {
  cleanup();
});

describe('CurrentPasswordForm', () => {
  test('explains why it needs the password and gives it to the page', async () => {
    const onConfirm = vi.fn().mockResolvedValue(undefined);
    const { user } = renderForm(onConfirm);
    expect(getPassword()).toHaveAccessibleDescription(
      'You need it to turn this off',
    );
    expect(getPassword()).toHaveAttribute('autocomplete', 'current-password');

    await user.type(getPassword(), 'safe-password');
    await user.click(screen.getByRole('button', { name: 'Continue' }));

    await waitFor(() =>
      expect(onConfirm).toHaveBeenCalledExactlyOnceWith('safe-password'),
    );
    expect(getPassword()).toBeValid();
  });

  test('asks for the password before it continues', async () => {
    const onConfirm = vi.fn();
    const { user } = renderForm(onConfirm);

    await user.click(screen.getByRole('button', { name: 'Continue' }));

    expect(await screen.findByText('Enter your password.')).toBeVisible();
    expect(getPassword()).toBeInvalid();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  test.each([
    {
      problem: 'the password is wrong',
      onConfirm: () => Promise.resolve('INVALID_PASSWORD'),
      message: 'Your current password is incorrect.',
    },
    {
      problem: 'the error has no text',
      onConfirm: () => Promise.resolve('SOMETHING_NEW'),
      message: 'We could not complete the change. Please try again.',
    },
    {
      problem: 'there is no connection',
      onConfirm: () => Promise.reject(new TypeError('Failed to fetch')),
      message: 'We could not complete the change. Please try again.',
    },
  ])('lets the person try again when $problem', async (failure) => {
    const { user } = renderForm(failure.onConfirm);

    await user.type(getPassword(), 'wrong-password');
    await user.click(screen.getByRole('button', { name: 'Continue' }));

    expect(await screen.findByText(failure.message)).toBeVisible();
    expect(getPassword()).toBeInvalid();
    expect(getPassword()).toHaveValue('wrong-password');
    expect(screen.getByRole('button', { name: 'Continue' })).toBeEnabled();
  });

  test('cannot be sent twice while the password is checked', async () => {
    const answer = Promise.withResolvers<undefined>();
    const { user } = renderForm(() => answer.promise);

    await user.type(getPassword(), 'safe-password');
    await user.click(screen.getByRole('button', { name: 'Continue' }));

    expect(
      await screen.findByRole('button', { name: 'Checking' }),
    ).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    expect(getPassword()).toBeDisabled();

    answer.resolve(undefined);
    expect(
      await screen.findByRole('button', { name: 'Continue' }),
    ).toBeEnabled();
  });

  test('can be left without a password', async () => {
    const onConfirm = vi.fn();
    const { onCancel, user } = renderForm(onConfirm);

    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(onCancel).toHaveBeenCalledOnce();
    expect(onConfirm).not.toHaveBeenCalled();
  });
});

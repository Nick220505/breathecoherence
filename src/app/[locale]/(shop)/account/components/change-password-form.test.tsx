import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { ChangePasswordForm } from './change-password-form';

const { mockChangePassword, mockToast } = vi.hoisted(() => ({
  mockChangePassword: vi.fn(),
  mockToast: { success: vi.fn() },
}));

vi.mock('@/lib/auth-client', () => ({
  authClient: { changePassword: mockChangePassword },
}));

vi.mock('sonner', () => ({ toast: mockToast }));

vi.mock('next-intl', () => ({
  useTranslations: () =>
    Object.assign((key: string) => key, { has: () => true }),
}));

describe('ChangePasswordForm', () => {
  afterEach(() => {
    cleanup();
    vi.resetAllMocks();
  });

  const submitForm = async (confirmPassword = 'new-password') => {
    const user = userEvent.setup();
    render(<ChangePasswordForm />);
    await user.type(screen.getByLabelText('currentPassword'), 'old-password');
    await user.type(screen.getByLabelText('newPassword'), 'new-password');
    await user.type(screen.getByLabelText('confirmPassword'), confirmPassword);
    await user.click(screen.getByRole('button', { name: 'submit' }));
  };

  test('changes the password, closes the other sessions and empties the form', async () => {
    mockChangePassword.mockResolvedValue({ error: null });
    await submitForm();

    await waitFor(() =>
      expect(mockToast.success).toHaveBeenCalledWith('success'),
    );
    expect(mockChangePassword).toHaveBeenCalledWith({
      currentPassword: 'old-password',
      newPassword: 'new-password',
      revokeOtherSessions: true,
    });
    await waitFor(() =>
      expect(screen.getByLabelText('currentPassword')).toHaveValue(''),
    );
  });

  test('does not send two passwords that are different', async () => {
    await submitForm('other-password');

    expect(
      await screen.findByText('validation.passwordsDontMatch'),
    ).toBeInTheDocument();
    expect(mockChangePassword).not.toHaveBeenCalled();
  });

  test('removes the message when the first password is corrected', async () => {
    await submitForm('other-password');
    await screen.findByText('validation.passwordsDontMatch');

    const user = userEvent.setup();
    await user.clear(screen.getByLabelText('newPassword'));
    await user.type(screen.getByLabelText('newPassword'), 'other-password');

    await waitFor(() =>
      expect(
        screen.queryByText('validation.passwordsDontMatch'),
      ).not.toBeInTheDocument(),
    );
  });

  test('keeps what was typed when the current password is wrong', async () => {
    mockChangePassword.mockResolvedValue({
      error: { code: 'INVALID_PASSWORD' },
    });
    await submitForm();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'errors.INVALID_PASSWORD',
    );
    expect(
      screen.getByLabelText('currentPassword'),
    ).toHaveAccessibleDescription('errors.INVALID_PASSWORD');
    expect(screen.getByLabelText('newPassword')).toHaveValue('new-password');
  });
});

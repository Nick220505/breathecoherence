import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { ResetPasswordForm } from './reset-password-form';

const { mockReset, mockPush, mockToast } = vi.hoisted(() => ({
  mockReset: vi.fn(),
  mockPush: vi.fn(),
  mockToast: { success: vi.fn() },
}));

vi.mock('@/lib/auth-client', () => ({
  authClient: { emailOtp: { resetPassword: mockReset } },
}));

vi.mock('sonner', () => ({ toast: mockToast }));

vi.mock('next-intl', () => ({
  useTranslations: () =>
    Object.assign((key: string) => key, { has: () => true }),
}));

vi.mock('@/i18n/navigation', () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
  useRouter: () => ({ push: mockPush }),
}));

describe('ResetPasswordForm', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe = vi.fn();
        unobserve = vi.fn();
        disconnect = vi.fn();
      },
    );
    document.elementFromPoint = () => null;
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.resetAllMocks();
  });

  const submitForm = async (confirmPassword = 'new-password') => {
    const user = userEvent.setup();
    render(<ResetPasswordForm email="camila@example.com" />);
    await user.type(screen.getByLabelText('code'), '123456');
    await user.type(screen.getByLabelText('password'), 'new-password');
    await user.type(screen.getByLabelText('confirmPassword'), confirmPassword);
    await user.click(screen.getByRole('button', { name: 'submit' }));
  };

  test('saves the new password and opens the sign in page', async () => {
    mockReset.mockResolvedValue({ error: null });
    await submitForm();

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/login'));
    expect(mockReset).toHaveBeenCalledWith({
      email: 'camila@example.com',
      otp: '123456',
      password: 'new-password',
    });
    expect(mockToast.success).toHaveBeenCalledWith('success');
  });

  test('does not send two passwords that are different', async () => {
    await submitForm('other-password');

    expect(
      await screen.findByText('validation.passwordsDontMatch'),
    ).toBeInTheDocument();
    expect(mockReset).not.toHaveBeenCalled();
  });

  test('removes the message when the first password is corrected', async () => {
    await submitForm('other-password');
    await screen.findByText('validation.passwordsDontMatch');

    const user = userEvent.setup();
    await user.clear(screen.getByLabelText('password'));
    await user.type(screen.getByLabelText('password'), 'other-password');

    await waitFor(() =>
      expect(
        screen.queryByText('validation.passwordsDontMatch'),
      ).not.toBeInTheDocument(),
    );
  });

  test('explains why the code was rejected', async () => {
    mockReset.mockResolvedValue({ error: { code: 'OTP_EXPIRED' } });
    await submitForm();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'errors.OTP_EXPIRED',
    );
    expect(screen.getByLabelText('code')).toHaveAccessibleDescription(
      'errors.OTP_EXPIRED',
    );
    expect(mockPush).not.toHaveBeenCalled();
  });
});

import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { ForgotPasswordForm } from './forgot-password-form';

const { mockRequestReset, mockPush } = vi.hoisted(() => ({
  mockRequestReset: vi.fn(),
  mockPush: vi.fn(),
}));

vi.mock('@/lib/auth-client', () => ({
  authClient: { emailOtp: { requestPasswordReset: mockRequestReset } },
}));

vi.mock('next-intl', () => ({
  useTranslations: () =>
    Object.assign((key: string) => key, {
      has: (key: string) => key === 'errors.TooManyRequestsError',
    }),
}));

vi.mock('@/i18n/navigation', () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
  useRouter: () => ({ push: mockPush }),
}));

describe('ForgotPasswordForm', () => {
  afterEach(() => {
    cleanup();
    vi.resetAllMocks();
  });

  test('asks for a code and opens the page to use it', async () => {
    const user = userEvent.setup();
    mockRequestReset.mockResolvedValue({ error: null });
    render(<ForgotPasswordForm />);

    await user.type(screen.getByLabelText('email'), 'camila@example.com');
    await user.click(screen.getByRole('button', { name: 'submit' }));

    await waitFor(() =>
      expect(mockPush).toHaveBeenCalledWith({
        pathname: '/reset-password',
        query: { email: 'camila@example.com' },
      }),
    );
    expect(mockRequestReset).toHaveBeenCalledWith({
      email: 'camila@example.com',
    });
  });

  test('does not send an empty email', async () => {
    const user = userEvent.setup();
    render(<ForgotPasswordForm />);

    await user.click(screen.getByRole('button', { name: 'submit' }));

    expect(
      await screen.findByText('validation.emailInvalid'),
    ).toBeInTheDocument();
    expect(mockRequestReset).not.toHaveBeenCalled();
  });

  test.each([
    { code: 'ANY', message: 'error' },
    { code: 'TooManyRequestsError', message: 'errors.TooManyRequestsError' },
  ])('stays on the form after the error $code', async ({ code, message }) => {
    const user = userEvent.setup();
    mockRequestReset.mockResolvedValue({ error: { code } });
    render(<ForgotPasswordForm />);

    await user.type(screen.getByLabelText('email'), 'camila@example.com');
    await user.click(screen.getByRole('button', { name: 'submit' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(mockPush).not.toHaveBeenCalled();
  });
});

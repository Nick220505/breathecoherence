import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { RegisterForm } from './register-form';

const { mockSignUp, mockPush } = vi.hoisted(() => ({
  mockSignUp: vi.fn(),
  mockPush: vi.fn(),
}));

vi.mock('@/lib/auth-client', () => ({
  authClient: { signUp: { email: mockSignUp } },
}));

vi.mock('next-intl', () => ({
  useTranslations: () =>
    Object.assign((key: string) => key, { has: () => true }),
}));

vi.mock('@/i18n/navigation', () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
  useRouter: () => ({ push: mockPush }),
}));

describe('RegisterForm', () => {
  afterEach(() => {
    cleanup();
    vi.resetAllMocks();
  });

  const submitForm = async (confirmPassword = 'safe-password') => {
    const user = userEvent.setup();
    render(<RegisterForm />);
    await user.type(screen.getByLabelText('name'), 'Camila Torres');
    await user.type(screen.getByLabelText('email'), 'camila@example.com');
    await user.type(screen.getByLabelText('password'), 'safe-password');
    await user.type(screen.getByLabelText('confirmPassword'), confirmPassword);
    await user.click(screen.getByRole('button', { name: 'submit' }));
  };

  test('creates the account and asks for the code', async () => {
    mockSignUp.mockResolvedValue({ error: null });
    await submitForm();

    await waitFor(() =>
      expect(mockPush).toHaveBeenCalledWith({
        pathname: '/verify',
        query: { email: 'camila@example.com' },
      }),
    );
    expect(mockSignUp).toHaveBeenCalledWith({
      name: 'Camila Torres',
      email: 'camila@example.com',
      password: 'safe-password',
    });
  });

  test('does not send two passwords that are different', async () => {
    await submitForm('other-password');

    expect(
      await screen.findByText('validation.passwordsDontMatch'),
    ).toBeInTheDocument();
    expect(mockSignUp).not.toHaveBeenCalled();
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

  test('stays on the form when the email could not be sent', async () => {
    mockSignUp.mockResolvedValue({ error: { code: 'EmailNotSentError' } });
    await submitForm();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'errors.EmailNotSentError',
    );
    expect(mockPush).not.toHaveBeenCalled();
  });

  test('explains next to the password why it was rejected', async () => {
    mockSignUp.mockResolvedValue({ error: { code: 'PASSWORD_COMPROMISED' } });
    await submitForm();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'errors.PASSWORD_COMPROMISED',
    );
    expect(screen.getByLabelText('password')).toHaveAccessibleDescription(
      'errors.PASSWORD_COMPROMISED',
    );

    await waitFor(() =>
      expect(screen.getByLabelText('password')).toBeEnabled(),
    );
    await userEvent.type(screen.getByLabelText('password'), '-2');

    await waitFor(() => expect(screen.getByLabelText('password')).toBeValid());
  });

  test('shows a general error when the connection fails', async () => {
    mockSignUp.mockRejectedValue(new Error('offline'));
    await submitForm();

    expect(await screen.findByRole('alert')).toHaveTextContent('error');
  });
});

import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { LoginForm } from './login-form';

const { mockSignIn } = vi.hoisted(() => ({ mockSignIn: vi.fn() }));

vi.mock('@/lib/auth-client', () => ({
  authClient: { signIn: { email: mockSignIn } },
}));

vi.mock('next-intl', () => ({
  useTranslations: () =>
    Object.assign((key: string) => key, { has: () => true }),
}));

vi.mock('./passkey-sign-in', () => ({ PasskeySignIn: () => null }));

vi.mock('@/i18n/navigation', () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

describe('LoginForm', () => {
  afterEach(() => {
    cleanup();
    vi.resetAllMocks();
  });

  test('asks for the code when the account uses two steps', async () => {
    const user = userEvent.setup();
    mockSignIn.mockResolvedValue({
      data: { twoFactorRedirect: true },
      error: null,
    });
    render(<LoginForm />);

    await user.type(screen.getByLabelText('email'), 'camila@example.com');
    await user.type(screen.getByLabelText('password'), 'safe-password');
    await user.click(screen.getByRole('button', { name: 'submit' }));

    expect(await screen.findByLabelText('appCode')).toBeInTheDocument();
    expect(screen.queryByLabelText('password')).not.toBeInTheDocument();
  });

  test('removes the rejection as soon as the person types again', async () => {
    const user = userEvent.setup();
    mockSignIn.mockResolvedValue({
      error: { code: 'INVALID_EMAIL_OR_PASSWORD' },
    });
    render(<LoginForm />);

    await user.type(screen.getByLabelText('email'), 'camila@example.com');
    await user.type(screen.getByLabelText('password'), 'wrong-password');
    await user.click(screen.getByRole('button', { name: 'submit' }));
    expect(
      await screen.findByText('errors.INVALID_EMAIL_OR_PASSWORD'),
    ).toBeInTheDocument();

    await waitFor(() =>
      expect(screen.getByLabelText('password')).toBeEnabled(),
    );
    await user.type(screen.getByLabelText('password'), 'x');

    await waitFor(() =>
      expect(
        screen.queryByText('errors.INVALID_EMAIL_OR_PASSWORD'),
      ).not.toBeInTheDocument(),
    );
  });
});

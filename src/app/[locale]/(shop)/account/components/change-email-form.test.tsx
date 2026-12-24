import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { ChangeEmailForm } from './change-email-form';

const { mockRequestChange } = vi.hoisted(() => ({
  mockRequestChange: vi.fn(),
}));

vi.mock('@/lib/auth-client', () => ({
  authClient: { emailOtp: { requestEmailChange: mockRequestChange } },
}));

vi.mock('next-intl', () => ({
  useTranslations: () =>
    Object.assign((key: string) => key, { has: () => true }),
}));

describe('ChangeEmailForm', () => {
  afterEach(() => {
    cleanup();
    vi.resetAllMocks();
  });

  const submitEmail = async (newEmail: string) => {
    const user = userEvent.setup();
    const onCodeSent = vi.fn();
    render(
      <ChangeEmailForm email="camila@example.com" onCodeSent={onCodeSent} />,
    );
    await user.clear(screen.getByLabelText('email'));
    await user.type(screen.getByLabelText('email'), newEmail);
    await user.click(screen.getByRole('button', { name: 'submit' }));
    return onCodeSent;
  };

  test('sends the code to the new email', async () => {
    mockRequestChange.mockResolvedValue({ error: null });
    const onCodeSent = await submitEmail('new@example.com');

    await waitFor(() =>
      expect(onCodeSent).toHaveBeenCalledWith('new@example.com'),
    );
    expect(mockRequestChange).toHaveBeenCalledWith({
      newEmail: 'new@example.com',
    });
  });

  test('does not ask for a code for the current email', async () => {
    await submitEmail('CAMILA@example.com');

    expect(await screen.findByText('validation.sameEmail')).toBeInTheDocument();
    expect(mockRequestChange).not.toHaveBeenCalled();
  });

  test('shows why the change was rejected', async () => {
    mockRequestChange.mockResolvedValue({ error: { code: 'ANY' } });
    const onCodeSent = await submitEmail('new@example.com');

    expect(await screen.findByRole('alert')).toHaveTextContent('errors.ANY');
    expect(onCodeSent).not.toHaveBeenCalled();
  });
});

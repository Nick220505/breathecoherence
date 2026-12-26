import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { ChangeEmailForm } from './change-email-form';

const { mockSendCode } = vi.hoisted(() => ({
  mockSendCode: vi.fn(),
}));

vi.mock('@/lib/auth-client', () => ({
  authClient: { emailOtp: { sendVerificationOtp: mockSendCode } },
}));

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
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

  test('sends a code to the current email first', async () => {
    mockSendCode.mockResolvedValue({ error: null });
    const onCodeSent = await submitEmail('new@example.com');

    await waitFor(() =>
      expect(onCodeSent).toHaveBeenCalledWith('new@example.com'),
    );
    expect(mockSendCode).toHaveBeenCalledWith({
      email: 'camila@example.com',
      type: 'email-verification',
    });
  });

  test('does not start a change to the current email', async () => {
    await submitEmail('CAMILA@example.com');

    expect(await screen.findByText('validation.sameEmail')).toBeInTheDocument();
    expect(mockSendCode).not.toHaveBeenCalled();
  });

  test('says when the code could not be sent', async () => {
    mockSendCode.mockResolvedValue({ error: { code: 'ANY' } });
    const onCodeSent = await submitEmail('new@example.com');

    expect(await screen.findByRole('alert')).toHaveTextContent('error');
    expect(onCodeSent).not.toHaveBeenCalled();
  });
});

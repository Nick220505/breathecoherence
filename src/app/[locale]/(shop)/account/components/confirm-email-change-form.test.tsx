import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { ConfirmEmailChangeForm } from './confirm-email-change-form';

const { mockChangeEmail, mockRefresh, mockToast } = vi.hoisted(() => ({
  mockChangeEmail: vi.fn(),
  mockRefresh: vi.fn(),
  mockToast: { success: vi.fn() },
}));

vi.mock('@/lib/auth-client', () => ({
  authClient: { emailOtp: { changeEmail: mockChangeEmail } },
}));

vi.mock('sonner', () => ({ toast: mockToast }));

vi.mock('next-intl', () => ({
  useTranslations: () =>
    Object.assign((key: string) => key, { has: () => true }),
}));

vi.mock('@/i18n/navigation', () => ({
  useRouter: () => ({ refresh: mockRefresh }),
}));

describe('ConfirmEmailChangeForm', () => {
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

  test('changes the email with the code', async () => {
    const user = userEvent.setup();
    const onFinish = vi.fn();
    mockChangeEmail.mockResolvedValue({ error: null });
    render(
      <ConfirmEmailChangeForm newEmail="new@example.com" onFinish={onFinish} />,
    );

    await user.type(screen.getByLabelText('code'), '123456');
    await user.click(screen.getByRole('button', { name: 'submit' }));

    await waitFor(() => expect(onFinish).toHaveBeenCalled());
    expect(mockChangeEmail).toHaveBeenCalledWith({
      newEmail: 'new@example.com',
      otp: '123456',
    });
    expect(mockRefresh).toHaveBeenCalled();
  });

  test('keeps the form open when the code is wrong', async () => {
    const user = userEvent.setup();
    const onFinish = vi.fn();
    mockChangeEmail.mockResolvedValue({ error: { code: 'INVALID_OTP' } });
    render(
      <ConfirmEmailChangeForm newEmail="new@example.com" onFinish={onFinish} />,
    );

    await user.type(screen.getByLabelText('code'), '000000');
    await user.click(screen.getByRole('button', { name: 'submit' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'errors.INVALID_OTP',
    );
    expect(screen.getByLabelText('code')).toHaveAccessibleDescription(
      'description errors.INVALID_OTP',
    );
    expect(onFinish).not.toHaveBeenCalled();
  });

  test('can be cancelled without changing anything', async () => {
    const user = userEvent.setup();
    const onFinish = vi.fn();
    render(
      <ConfirmEmailChangeForm newEmail="new@example.com" onFinish={onFinish} />,
    );

    await user.click(screen.getByRole('button', { name: 'cancel' }));

    expect(onFinish).toHaveBeenCalled();
    expect(mockChangeEmail).not.toHaveBeenCalled();
  });
});

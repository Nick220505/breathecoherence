import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { ConfirmCurrentEmailForm } from './confirm-current-email-form';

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

describe('ConfirmCurrentEmailForm', () => {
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

  const renderForm = () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    render(
      <ConfirmCurrentEmailForm
        email="camila@example.com"
        newEmail="new@example.com"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );
    return { onConfirm, onCancel };
  };

  test('asks for the code of the new email with the code of the current one', async () => {
    const user = userEvent.setup();
    mockRequestChange.mockResolvedValue({ error: null });
    const { onConfirm } = renderForm();

    await user.type(screen.getByLabelText('code'), '123456');
    await user.click(screen.getByRole('button', { name: 'submit' }));

    await waitFor(() => expect(onConfirm).toHaveBeenCalled());
    expect(mockRequestChange).toHaveBeenCalledWith({
      newEmail: 'new@example.com',
      otp: '123456',
    });
  });

  test('does not send an incomplete code', async () => {
    const user = userEvent.setup();
    renderForm();

    await user.type(screen.getByLabelText('code'), '123');
    await user.click(screen.getByRole('button', { name: 'submit' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'validation.codeLength',
    );
    expect(mockRequestChange).not.toHaveBeenCalled();
  });

  test('keeps the form open when the code is wrong', async () => {
    const user = userEvent.setup();
    mockRequestChange.mockResolvedValue({ error: { code: 'INVALID_OTP' } });
    const { onConfirm } = renderForm();

    await user.type(screen.getByLabelText('code'), '000000');
    await user.click(screen.getByRole('button', { name: 'submit' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'errors.INVALID_OTP',
    );
    expect(screen.getByLabelText('code')).toHaveAccessibleDescription(
      'description errors.INVALID_OTP',
    );
    expect(onConfirm).not.toHaveBeenCalled();
  });

  test('says when the server cannot be reached', async () => {
    const user = userEvent.setup();
    mockRequestChange.mockRejectedValue(new Error('offline'));
    const { onConfirm } = renderForm();

    await user.type(screen.getByLabelText('code'), '123456');
    await user.click(screen.getByRole('button', { name: 'submit' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('error');
    expect(onConfirm).not.toHaveBeenCalled();
  });

  test('can be cancelled without changing anything', async () => {
    const user = userEvent.setup();
    const { onCancel } = renderForm();

    await user.click(screen.getByRole('button', { name: 'cancel' }));

    expect(onCancel).toHaveBeenCalled();
    expect(mockRequestChange).not.toHaveBeenCalled();
  });
});

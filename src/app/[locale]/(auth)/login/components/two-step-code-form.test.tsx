import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { TwoStepCodeForm } from './two-step-code-form';

const { twoFactor, mockPush } = vi.hoisted(() => ({
  twoFactor: { verifyTotp: vi.fn(), verifyBackupCode: vi.fn() },
  mockPush: vi.fn(),
}));

vi.mock('@/lib/auth-client', () => ({ authClient: { twoFactor } }));

vi.mock('next-intl', () => ({
  useTranslations: () =>
    Object.assign((key: string) => key, { has: () => true }),
}));

vi.mock('@/i18n/navigation', () => ({
  useRouter: () => ({ push: mockPush, refresh: vi.fn() }),
}));

describe('TwoStepCodeForm', () => {
  afterEach(() => {
    cleanup();
    vi.resetAllMocks();
  });

  test('opens the store with the code of the app', async () => {
    const user = userEvent.setup();
    twoFactor.verifyTotp.mockResolvedValue({ data: {}, error: null });
    render(<TwoStepCodeForm onCancel={vi.fn()} />);

    await user.type(screen.getByLabelText('appCode'), '123456');
    await user.click(screen.getByRole('button', { name: 'submit' }));

    await vi.waitFor(() => expect(mockPush).toHaveBeenCalledWith('/'));
    expect(twoFactor.verifyTotp).toHaveBeenCalledWith({ code: '123456' });
  });

  test('accepts a backup code and says when it is not correct', async () => {
    const user = userEvent.setup();
    twoFactor.verifyBackupCode.mockResolvedValue({
      error: { code: 'INVALID_BACKUP_CODE' },
    });
    render(<TwoStepCodeForm onCancel={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: 'useBackup' }));
    await user.type(screen.getByLabelText('backupCode'), 'abcde-fghij');
    await user.click(screen.getByRole('button', { name: 'submit' }));

    expect(
      await screen.findByText('errors.INVALID_BACKUP_CODE'),
    ).toBeInTheDocument();
    expect(twoFactor.verifyBackupCode).toHaveBeenCalledWith({
      code: 'abcde-fghij',
    });
    expect(mockPush).not.toHaveBeenCalled();
  });

  test('goes back to the password', async () => {
    const onCancel = vi.fn();
    render(<TwoStepCodeForm onCancel={onCancel} />);

    await userEvent.click(screen.getByRole('button', { name: 'cancel' }));

    expect(onCancel).toHaveBeenCalled();
  });
});

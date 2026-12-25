import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { TwoStepSignIn } from '.';

const { twoFactor, mockRefresh } = vi.hoisted(() => ({
  twoFactor: {
    enable: vi.fn(),
    verifyTotp: vi.fn(),
    generateBackupCodes: vi.fn(),
    disable: vi.fn(),
  },
  mockRefresh: vi.fn(),
}));

vi.mock('@/lib/auth-client', () => ({ authClient: { twoFactor } }));

vi.mock('next-intl', () => ({
  useTranslations: () =>
    Object.assign((key: string) => key, {
      has: (key: string) => !key.includes('UNKNOWN'),
    }),
}));

vi.mock('@/i18n/navigation', () => ({
  useRouter: () => ({ refresh: mockRefresh }),
}));

const enterPassword = async (button: string) => {
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: button }));
  await user.type(screen.getByLabelText('password'), 'safe-password');
  await user.click(screen.getByRole('button', { name: 'submit' }));
  return user;
};

describe('TwoStepSignIn', () => {
  afterEach(() => {
    cleanup();
    vi.resetAllMocks();
  });

  test('turns it on with the password, the code and the backup codes', async () => {
    twoFactor.enable.mockResolvedValue({
      data: {
        method: 'totp',
        totpURI: 'otpauth://totp/Store:ana?secret=ABCDEF',
        backupCodes: ['first-code', 'second-code'],
      },
    });
    twoFactor.verifyTotp.mockResolvedValue({ data: {}, error: null });
    render(<TwoStepSignIn isEnabled={false} isRequired />);
    expect(screen.getByText('required')).toBeInTheDocument();

    const user = await enterPassword('enable');
    expect(await screen.findByText('ABCDEF')).toBeInTheDocument();
    expect(screen.queryByText('first-code')).not.toBeInTheDocument();
    await user.type(screen.getByLabelText('code'), '123456');
    await user.click(screen.getByRole('button', { name: 'submit' }));

    expect(await screen.findByText('first-code')).toBeInTheDocument();
    expect(twoFactor.enable).toHaveBeenCalledWith({
      password: 'safe-password',
    });
    expect(twoFactor.verifyTotp).toHaveBeenCalledWith({ code: '123456' });

    expect(mockRefresh).toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'done' }));
    expect(screen.queryByText('first-code')).not.toBeInTheDocument();
  });

  test('says when the code is not correct', async () => {
    twoFactor.enable.mockResolvedValue({
      data: {
        method: 'totp',
        totpURI: 'otpauth://totp/Store:ana?secret=ABCDEF',
        backupCodes: ['first-code'],
      },
    });
    twoFactor.verifyTotp.mockResolvedValue({ error: { code: 'INVALID_CODE' } });
    render(<TwoStepSignIn isEnabled={false} isRequired={false} />);

    const user = await enterPassword('enable');
    await user.type(await screen.findByLabelText('code'), '000000');
    await user.click(screen.getByRole('button', { name: 'submit' }));

    expect(await screen.findByText('errors.INVALID_CODE')).toBeInTheDocument();
    expect(screen.queryByText('first-code')).not.toBeInTheDocument();
  });

  test.each([
    { code: 'INVALID_PASSWORD', message: 'errors.INVALID_PASSWORD' },
    { code: undefined, message: 'error' },
  ])('stays on the password when it fails with $code', async (error) => {
    twoFactor.disable.mockResolvedValue({ error });
    render(<TwoStepSignIn isEnabled isRequired={false} />);

    await enterPassword('disable');

    expect(await screen.findByText(error.message)).toBeInTheDocument();
    expect(mockRefresh).not.toHaveBeenCalled();
  });

  test('shows new backup codes', async () => {
    twoFactor.generateBackupCodes.mockResolvedValue({
      data: { backupCodes: ['new-code'] },
    });
    render(<TwoStepSignIn isEnabled isRequired={false} />);

    await enterPassword('newCodes');

    expect(await screen.findByText('new-code')).toBeInTheDocument();
  });

  test('turns it off', async () => {
    twoFactor.disable.mockResolvedValue({ data: { status: true } });
    render(<TwoStepSignIn isEnabled isRequired={false} />);

    await enterPassword('disable');

    await vi.waitFor(() => expect(mockRefresh).toHaveBeenCalled());
  });
});

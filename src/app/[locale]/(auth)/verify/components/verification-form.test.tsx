import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { VerificationForm } from './verification-form';

const { mockVerify, mockSend, mockPush, mockRefresh, mockToast } = vi.hoisted(
  () => ({
    mockVerify: vi.fn(),
    mockSend: vi.fn(),
    mockPush: vi.fn(),
    mockRefresh: vi.fn(),
    mockToast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
  }),
);

vi.mock('@/lib/auth-client', () => ({
  authClient: {
    emailOtp: { verifyEmail: mockVerify, sendVerificationOtp: mockSend },
  },
}));

vi.mock('sonner', () => ({ toast: mockToast }));

vi.mock('next-intl', () => ({
  useTranslations: () =>
    Object.assign((key: string) => key, { has: () => true }),
}));

vi.mock('@/i18n/navigation', () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
  useRouter: () => ({ push: mockPush, refresh: mockRefresh }),
}));

describe('VerificationForm', () => {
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

  test('confirms the email with the code and opens the home page', async () => {
    const user = userEvent.setup();
    mockVerify.mockResolvedValue({
      data: { token: 'session-token' },
      error: null,
    });
    render(<VerificationForm email="camila@example.com" />);

    await user.type(screen.getByRole('textbox'), '123456');
    await user.click(screen.getByRole('button', { name: 'submit' }));

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/'));
    expect(mockVerify).toHaveBeenCalledWith({
      email: 'camila@example.com',
      otp: '123456',
    });
    expect(mockRefresh).toHaveBeenCalled();
  });

  test('sends a person whose email was already confirmed to sign in', async () => {
    const user = userEvent.setup();
    mockVerify.mockResolvedValue({ data: { token: null }, error: null });
    render(<VerificationForm email="camila@example.com" />);

    await user.type(screen.getByRole('textbox'), '123456');
    await user.click(screen.getByRole('button', { name: 'submit' }));

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/login'));
    expect(mockToast.info).toHaveBeenCalledWith('alreadyConfirmed');
    expect(mockPush).not.toHaveBeenCalledWith('/');
  });

  test('does not send an incomplete code', async () => {
    const user = userEvent.setup();
    render(<VerificationForm email="camila@example.com" />);

    await user.type(screen.getByRole('textbox'), '123');
    await user.click(screen.getByRole('button', { name: 'submit' }));

    expect(
      await screen.findByText('validation.codeLength'),
    ).toBeInTheDocument();
    expect(mockVerify).not.toHaveBeenCalled();
  });

  test('explains why the code was rejected', async () => {
    const user = userEvent.setup();
    mockVerify.mockResolvedValue({ error: { code: 'INVALID_OTP' } });
    render(<VerificationForm email="camila@example.com" />);

    await user.type(screen.getByRole('textbox'), '000000');
    await user.click(screen.getByRole('button', { name: 'submit' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'errors.INVALID_OTP',
    );
    expect(screen.getByRole('textbox')).toHaveAccessibleDescription(
      'errors.INVALID_OTP',
    );
    expect(mockPush).not.toHaveBeenCalled();
  });

  test('sends another code and empties the earlier one', async () => {
    const user = userEvent.setup();
    mockSend.mockResolvedValue({ error: null });
    render(<VerificationForm email="camila@example.com" />);

    await user.type(screen.getByRole('textbox'), '123');
    await user.click(screen.getByRole('button', { name: 'resend' }));

    await waitFor(() =>
      expect(mockToast.success).toHaveBeenCalledWith('resendSuccess'),
    );
    expect(mockSend).toHaveBeenCalledWith({
      email: 'camila@example.com',
      type: 'email-verification',
    });
    await waitFor(() => expect(screen.getByRole('textbox')).toHaveValue(''));
  });

  test('removes the message about the earlier code when another one is requested', async () => {
    const user = userEvent.setup();
    mockVerify.mockResolvedValue({ error: { code: 'OTP_EXPIRED' } });
    mockSend.mockRejectedValue(new Error('offline'));
    render(<VerificationForm email="camila@example.com" />);

    await user.type(screen.getByRole('textbox'), '000000');
    await user.click(screen.getByRole('button', { name: 'submit' }));
    await screen.findByText('errors.OTP_EXPIRED');
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'resend' })).toBeEnabled(),
    );
    await user.click(screen.getByRole('button', { name: 'resend' }));

    await waitFor(() =>
      expect(screen.queryByText('errors.OTP_EXPIRED')).not.toBeInTheDocument(),
    );
  });

  test('says when the email already received several codes', async () => {
    const user = userEvent.setup();
    mockSend.mockResolvedValue({ error: { code: 'TooManyRequestsError' } });
    render(<VerificationForm email="camila@example.com" />);

    await user.click(screen.getByRole('button', { name: 'resend' }));

    await waitFor(() =>
      expect(mockToast.error).toHaveBeenCalledWith(
        'errors.TooManyRequestsError',
      ),
    );
  });

  test('says when another code could not be sent', async () => {
    const user = userEvent.setup();
    mockSend.mockRejectedValue(new Error('offline'));
    render(<VerificationForm email="camila@example.com" />);

    await user.click(screen.getByRole('button', { name: 'resend' }));

    await waitFor(() =>
      expect(mockToast.error).toHaveBeenCalledWith('resendError'),
    );
  });
});

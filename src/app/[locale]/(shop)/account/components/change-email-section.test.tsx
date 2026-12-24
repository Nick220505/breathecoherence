import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi, afterEach } from 'vitest';

import { ChangeEmailSection } from './change-email-section';

vi.mock('./change-email-form', () => ({
  ChangeEmailForm: ({
    email,
    onCodeSent,
  }: {
    email: string;
    onCodeSent: (email: string) => void;
  }) => (
    <div data-testid="change-email-form">
      <input aria-label="New email" defaultValue={email} />
      <button onClick={() => onCodeSent('new@example.com')}>Send Code</button>
    </div>
  ),
}));

vi.mock('./confirm-email-change-form', () => ({
  ConfirmEmailChangeForm: ({
    newEmail,
    onFinish,
  }: {
    newEmail: string;
    onFinish: () => void;
  }) => (
    <div data-testid="confirm-email-change-form">
      <div>{newEmail}</div>
      <button onClick={onFinish}>Finish</button>
    </div>
  ),
}));

afterEach(() => {
  cleanup();
});

describe('ChangeEmailSection', () => {
  test('renders change email form initially', () => {
    render(<ChangeEmailSection email="test@example.com" />);

    expect(screen.getByTestId('change-email-form')).toBeInTheDocument();
  });

  test('switches to confirm form when code is sent', async () => {
    const user = userEvent.setup();
    render(<ChangeEmailSection email="test@example.com" />);

    const sendButton = screen.getByText('Send Code');
    await user.click(sendButton);

    expect(screen.getByTestId('confirm-email-change-form')).toBeInTheDocument();
    expect(screen.getByText('new@example.com')).toBeInTheDocument();
  });

  test('returns to change form when finished', async () => {
    const user = userEvent.setup();
    render(<ChangeEmailSection email="test@example.com" />);

    const sendButton = screen.getByText('Send Code');
    await user.click(sendButton);

    const finishButton = screen.getByText('Finish');
    await user.click(finishButton);

    expect(screen.getByTestId('change-email-form')).toBeInTheDocument();
  });

  test('shows the new address after the change', () => {
    const { rerender } = render(<ChangeEmailSection email="old@example.com" />);
    rerender(<ChangeEmailSection email="new@example.com" />);

    expect(screen.getByLabelText('New email')).toHaveValue('new@example.com');
  });
});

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

vi.mock('./confirm-current-email-form', () => ({
  ConfirmCurrentEmailForm: ({
    email,
    onConfirm,
    onCancel,
  }: {
    email: string;
    onConfirm: () => void;
    onCancel: () => void;
  }) => (
    <div data-testid="confirm-current-email-form">
      <div>{email}</div>
      <button onClick={onConfirm}>Confirm Current</button>
      <button onClick={onCancel}>Cancel</button>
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

  test('asks for the code of the current email before the one of the new email', async () => {
    const user = userEvent.setup();
    render(<ChangeEmailSection email="test@example.com" />);

    await user.click(screen.getByText('Send Code'));

    expect(
      screen.getByTestId('confirm-current-email-form'),
    ).toBeInTheDocument();
    expect(screen.getByText('test@example.com')).toBeInTheDocument();

    await user.click(screen.getByText('Confirm Current'));

    expect(screen.getByTestId('confirm-email-change-form')).toBeInTheDocument();
    expect(screen.getByText('new@example.com')).toBeInTheDocument();
  });

  test('returns to the first form when the change is cancelled', async () => {
    const user = userEvent.setup();
    render(<ChangeEmailSection email="test@example.com" />);

    await user.click(screen.getByText('Send Code'));
    await user.click(screen.getByText('Cancel'));

    expect(screen.getByTestId('change-email-form')).toBeInTheDocument();
  });

  test('returns to the first form when finished', async () => {
    const user = userEvent.setup();
    render(<ChangeEmailSection email="test@example.com" />);

    await user.click(screen.getByText('Send Code'));
    await user.click(screen.getByText('Confirm Current'));
    await user.click(screen.getByText('Finish'));

    expect(screen.getByTestId('change-email-form')).toBeInTheDocument();
  });

  test('shows the new address after the change', () => {
    const { rerender } = render(<ChangeEmailSection email="old@example.com" />);
    rerender(<ChangeEmailSection email="new@example.com" />);

    expect(screen.getByLabelText('New email')).toHaveValue('new@example.com');
  });
});

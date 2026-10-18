import '@testing-library/jest-dom/vitest';
import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi, afterEach } from 'vitest';

import { CreateUserButton } from './create-user-button';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

vi.mock('./create-user-dialog', () => ({
  CreateUserDialog: ({
    open,
    onOpenChange,
  }: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
  }) => (
    <div data-testid="create-user-dialog">
      <div>Dialog open: {open.toString()}</div>
      <button onClick={() => onOpenChange(false)}>Close</button>
    </div>
  ),
}));

afterEach(() => {
  cleanup();
});

describe('CreateUserButton', () => {
  test('renders button with correct text', () => {
    render(<CreateUserButton />);

    const button = screen.getByRole('button', { name: 'addUser' });
    expect(button).toBeInTheDocument();
  });

  test('opens dialog when button is clicked', async () => {
    const user = userEvent.setup();
    render(<CreateUserButton />);

    const button = screen.getByRole('button', { name: 'addUser' });
    await user.click(button);

    const dialog = screen.getByTestId('create-user-dialog');
    expect(dialog).toBeInTheDocument();
    expect(dialog).toHaveTextContent('Dialog open: true');
  });

  test('closes dialog when onOpenChange is called', async () => {
    const user = userEvent.setup();
    render(<CreateUserButton />);

    const button = screen.getByRole('button', { name: 'addUser' });
    await user.click(button);

    const closeButton = screen.getByText('Close');
    await user.click(closeButton);

    const dialog = screen.getByTestId('create-user-dialog');
    expect(dialog).toHaveTextContent('Dialog open: false');
  });
});

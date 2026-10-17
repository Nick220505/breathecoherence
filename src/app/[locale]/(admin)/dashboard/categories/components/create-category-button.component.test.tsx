import '@testing-library/jest-dom/vitest';
import { describe, expect, test, afterEach, vi } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { CreateCategoryButton } from './create-category-button';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

vi.mock('./create-category-dialog', () => ({
  CreateCategoryDialog: ({
    open,
    onOpenChange,
  }: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
  }) => (
    <div data-testid="create-category-dialog">
      <div>Dialog open: {open.toString()}</div>
      <button onClick={() => onOpenChange(false)}>Close</button>
    </div>
  ),
}));

afterEach(() => {
  cleanup();
});

describe('CreateCategoryButton', () => {
  test('renders button with correct text', () => {
    render(<CreateCategoryButton />);

    const button = screen.getByRole('button', { name: 'addCategory' });
    expect(button).toBeInTheDocument();
  });

  test('opens dialog when button is clicked', async () => {
    const user = userEvent.setup();
    render(<CreateCategoryButton />);

    const button = screen.getByRole('button', { name: 'addCategory' });
    await user.click(button);

    const dialog = screen.getByTestId('create-category-dialog');
    expect(dialog).toBeInTheDocument();
    expect(dialog).toHaveTextContent('Dialog open: true');
  });

  test('closes dialog when onOpenChange is called', async () => {
    const user = userEvent.setup();
    render(<CreateCategoryButton />);

    const button = screen.getByRole('button', { name: 'addCategory' });
    await user.click(button);

    const closeButton = screen.getByText('Close');
    await user.click(closeButton);

    const dialog = screen.getByTestId('create-category-dialog');
    expect(dialog).toHaveTextContent('Dialog open: false');
  });
});

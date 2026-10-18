import '@testing-library/jest-dom/vitest';
import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, afterEach, vi } from 'vitest';

import { CreateProductButton } from './create-product-button';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

vi.mock('./create-product-dialog', () => ({
  CreateProductDialog: ({
    open,
    onOpenChange,
  }: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
  }) => (
    <div data-testid="create-product-dialog">
      <div>Dialog open: {open.toString()}</div>
      <button onClick={() => onOpenChange(false)}>Close</button>
    </div>
  ),
}));

afterEach(() => {
  cleanup();
});

describe('CreateProductButton', () => {
  test('renders button with correct text', () => {
    render(<CreateProductButton />);

    const button = screen.getByRole('button', { name: 'addProduct' });
    expect(button).toBeInTheDocument();
  });

  test('opens dialog when button is clicked', async () => {
    const user = userEvent.setup();
    render(<CreateProductButton />);

    const button = screen.getByRole('button', { name: 'addProduct' });
    await user.click(button);

    const dialog = screen.getByTestId('create-product-dialog');
    expect(dialog).toBeInTheDocument();
    expect(dialog).toHaveTextContent('Dialog open: true');
  });

  test('closes dialog when onOpenChange is called', async () => {
    const user = userEvent.setup();
    render(<CreateProductButton />);

    const button = screen.getByRole('button', { name: 'addProduct' });
    await user.click(button);

    const closeButton = screen.getByText('Close');
    await user.click(closeButton);

    const dialog = screen.getByTestId('create-product-dialog');
    expect(dialog).toHaveTextContent('Dialog open: false');
  });
});

import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, afterEach, vi } from 'vitest';

import { CreateProductButton } from './create-product-button';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

vi.mock('./product-form-dialog', () => ({
  ProductFormDialog: ({
    open,
    onOpenChange,
  }: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
  }) => (
    <div data-testid="product-form-dialog">
      <div>Dialog open: {open.toString()}</div>
      <input aria-label="Name" />
      <button onClick={() => onOpenChange(false)}>Close</button>
    </div>
  ),
}));

afterEach(() => {
  cleanup();
});

describe('CreateProductButton', () => {
  test('renders button with correct text', () => {
    render(<CreateProductButton categories={[]} />);

    const button = screen.getByRole('button', { name: 'addProduct' });
    expect(button).toBeInTheDocument();
  });

  test('opens dialog when button is clicked', async () => {
    const user = userEvent.setup();
    render(<CreateProductButton categories={[]} />);

    const button = screen.getByRole('button', { name: 'addProduct' });
    await user.click(button);

    const dialog = screen.getByTestId('product-form-dialog');
    expect(dialog).toBeInTheDocument();
    expect(dialog).toHaveTextContent('Dialog open: true');
  });

  test('closes dialog when onOpenChange is called', async () => {
    const user = userEvent.setup();
    render(<CreateProductButton categories={[]} />);

    const button = screen.getByRole('button', { name: 'addProduct' });
    await user.click(button);

    const closeButton = screen.getByText('Close');
    await user.click(closeButton);

    expect(screen.getByTestId('product-form-dialog')).toHaveTextContent(
      'Dialog open: false',
    );
  });

  test('starts with an empty form every time it opens', async () => {
    const user = userEvent.setup();
    render(<CreateProductButton categories={[]} />);
    const button = screen.getByRole('button', { name: 'addProduct' });

    await user.click(button);
    await user.type(screen.getByRole('textbox', { name: 'Name' }), 'Rose');
    await user.click(screen.getByText('Close'));
    await user.click(button);

    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('');
  });
});

import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { Input } from './input';

const onChange = vi.fn(
  (event: React.ChangeEvent<HTMLInputElement>) => event.target.value,
);

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('Input', () => {
  test('reports what the person writes', async () => {
    const user = userEvent.setup();
    render(<Input aria-label="Reason" onChange={onChange} />);

    await user.type(screen.getByRole('textbox', { name: 'Reason' }), 'Hi');

    expect(screen.getByRole('textbox')).toHaveValue('Hi');
    expect(onChange).toHaveLastReturnedWith('Hi');
  });

  test('does not accept text while it is disabled', async () => {
    const user = userEvent.setup();
    render(<Input aria-label="Reason" disabled onChange={onChange} />);

    await user.type(screen.getByRole('textbox', { name: 'Reason' }), 'Hi');

    expect(screen.getByRole('textbox')).toHaveValue('');
    expect(onChange).not.toHaveBeenCalled();
  });

  test('hides a password and keeps the type it receives', () => {
    render(<Input aria-label="Password" type="password" />);

    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Password')).toHaveAttribute(
      'type',
      'password',
    );
  });

  test('replaces a default style with the one it receives', () => {
    render(<Input aria-label="Reason" className="px-8" />);

    expect(screen.getByRole('textbox')).toHaveClass('px-8');
    expect(screen.getByRole('textbox')).not.toHaveClass('px-3');
  });
});

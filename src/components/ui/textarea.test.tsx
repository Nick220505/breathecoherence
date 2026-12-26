import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { Textarea } from './textarea';

const onChange = vi.fn(
  (event: React.ChangeEvent<HTMLTextAreaElement>) => event.target.value,
);

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('Textarea', () => {
  test('reports what the person writes', async () => {
    const user = userEvent.setup();
    render(<Textarea aria-label="Reason" onChange={onChange} />);

    await user.type(screen.getByRole('textbox', { name: 'Reason' }), 'Hi');

    expect(screen.getByRole('textbox')).toHaveValue('Hi');
    expect(onChange).toHaveLastReturnedWith('Hi');
  });

  test('does not accept text while it is disabled', async () => {
    const user = userEvent.setup();
    render(<Textarea aria-label="Reason" disabled onChange={onChange} />);

    await user.type(screen.getByRole('textbox', { name: 'Reason' }), 'Hi');

    expect(screen.getByRole('textbox')).toHaveValue('');
    expect(onChange).not.toHaveBeenCalled();
  });

  test('replaces a default style with the one it receives', () => {
    render(<Textarea aria-label="Reason" className="px-8" />);

    expect(screen.getByRole('textbox')).toHaveClass('px-8');
    expect(screen.getByRole('textbox')).not.toHaveClass('px-3');
  });
});

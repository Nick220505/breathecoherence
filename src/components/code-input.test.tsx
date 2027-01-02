import { useState } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { CodeInput } from './code-input';

const onComplete = vi.fn();

const CodeForm = ({ disabled = false }: Readonly<{ disabled?: boolean }>) => {
  const [code, setCode] = useState('');

  return (
    <CodeInput
      aria-label="Code"
      value={code}
      disabled={disabled}
      onChange={(value) => {
        setCode(value);
        onComplete(value);
      }}
    />
  );
};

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
  vi.clearAllMocks();
});

const getSlots = (container: HTMLElement) =>
  [...container.querySelectorAll('[data-slot="input-otp-slot"]')].map(
    (slot) => slot.textContent,
  );

describe('CodeInput', () => {
  test('shows each digit in its own box', async () => {
    const user = userEvent.setup();
    const { container } = render(<CodeForm />);
    expect(getSlots(container)).toEqual(['', '', '', '', '', '']);

    await user.type(screen.getByRole('textbox', { name: 'Code' }), '123');

    expect(getSlots(container)).toEqual(['1', '2', '3', '', '', '']);
    expect(onComplete).toHaveBeenLastCalledWith('123');
  });

  test('takes a code of six digits and ignores the rest', async () => {
    const user = userEvent.setup();
    render(<CodeForm />);

    await user.type(screen.getByRole('textbox', { name: 'Code' }), '1234567');

    expect(screen.getByRole('textbox', { name: 'Code' })).toHaveValue('123456');
  });

  test('cannot be used while it is disabled', () => {
    render(<CodeForm disabled />);

    expect(screen.getByRole('textbox', { name: 'Code' })).toBeDisabled();
  });
});

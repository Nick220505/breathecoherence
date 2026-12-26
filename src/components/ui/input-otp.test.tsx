import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import {
  InputOTP,
  InputOTPGroup,
  InputOTPSeparator,
  InputOTPSlot,
} from './input-otp';

const onComplete = vi.fn();

const renderCode = () =>
  render(
    <InputOTP maxLength={2} aria-label="Code" onComplete={onComplete}>
      <InputOTPGroup>
        <InputOTPSlot index={0} data-testid="first" />
      </InputOTPGroup>
      <InputOTPSeparator />
      <InputOTPGroup>
        <InputOTPSlot index={1} data-testid="second" />
      </InputOTPGroup>
    </InputOTP>,
  );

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

describe('InputOTP', () => {
  test('fills one box per character and reports the complete code', async () => {
    const user = userEvent.setup();
    renderCode();
    const input = screen.getByRole('textbox', { name: 'Code' });

    await user.type(input, '1');
    expect(screen.getByTestId('first')).toHaveTextContent('1');
    expect(screen.getByTestId('second')).toHaveTextContent('');
    expect(onComplete).not.toHaveBeenCalled();

    await user.type(input, '2');
    expect(screen.getByTestId('second')).toHaveTextContent('2');
    expect(onComplete).toHaveBeenCalledExactlyOnceWith('12');
  });

  test('marks the box where the next character goes', async () => {
    const user = userEvent.setup();
    renderCode();
    expect(screen.getByTestId('first')).toHaveAttribute('data-active', 'false');

    await user.click(screen.getByRole('textbox', { name: 'Code' }));

    expect(screen.getByTestId('first')).toHaveAttribute('data-active', 'true');
    expect(screen.getByTestId('second')).toHaveAttribute(
      'data-active',
      'false',
    );
  });

  test('separates the groups', () => {
    renderCode();

    expect(screen.getByRole('separator')).toBeInTheDocument();
  });
});

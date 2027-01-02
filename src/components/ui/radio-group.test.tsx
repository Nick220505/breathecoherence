import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { RadioGroup, RadioGroupItem } from './radio-group';

const onValueChange = vi.fn();

const renderOptions = () =>
  render(
    <RadioGroup
      aria-label="Payment"
      defaultValue="card"
      onValueChange={onValueChange}
    >
      <RadioGroupItem value="card" aria-label="Card" />
      <RadioGroupItem value="cash" aria-label="Cash" />
      <RadioGroupItem value="paypal" aria-label="PayPal" disabled />
    </RadioGroup>,
  );

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('RadioGroup', () => {
  test('keeps only one option chosen', async () => {
    const user = userEvent.setup();
    renderOptions();
    expect(
      screen.getByRole('radiogroup', { name: 'Payment' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Card' })).toBeChecked();

    await user.click(screen.getByRole('radio', { name: 'Cash' }));

    expect(screen.getByRole('radio', { name: 'Cash' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Card' })).not.toBeChecked();
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith(
      'cash',
      expect.anything(),
    );
  });

  test('changes the option with the arrow keys', async () => {
    const user = userEvent.setup();
    renderOptions();

    await user.tab();
    await user.keyboard('{ArrowDown}');

    expect(screen.getByRole('radio', { name: 'Cash' })).toBeChecked();
  });

  test('does not choose a disabled option', async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    renderOptions();

    await user.click(screen.getByRole('radio', { name: 'PayPal' }));

    expect(screen.getByRole('radio', { name: 'PayPal' })).not.toBeChecked();
    expect(onValueChange).not.toHaveBeenCalled();
  });
});

import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test, vi } from 'vitest';

import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from './select';

const onValueChange = vi.fn();
const statuses = { paid: 'Paid', shipped: 'Shipped', cancelled: 'Cancelled' };

const renderSelect = (disabled = false) =>
  render(
    <Select items={statuses} disabled={disabled} onValueChange={onValueChange}>
      <SelectTrigger aria-label="Status" size="sm">
        <SelectValue placeholder="Choose a status" />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          <SelectLabel>Open orders</SelectLabel>
          <SelectItem value="paid">Paid</SelectItem>
          <SelectItem value="shipped">Shipped</SelectItem>
        </SelectGroup>
        <SelectSeparator />
        <SelectItem value="cancelled" disabled>
          Cancelled
        </SelectItem>
      </SelectContent>
    </Select>,
  );

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('Select', () => {
  test('shows the chosen option in place of the hint and closes', async () => {
    const user = userEvent.setup();
    renderSelect();
    const trigger = screen.getByRole('combobox', { name: 'Status' });
    expect(trigger).toHaveTextContent('Choose a status');

    await user.click(trigger);
    await user.click(await screen.findByRole('option', { name: 'Shipped' }));

    await waitFor(() =>
      expect(screen.queryByRole('listbox')).not.toBeInTheDocument(),
    );
    expect(trigger).toHaveTextContent('Shipped');
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith(
      'shipped',
      expect.anything(),
    );
  });

  test('can be used with the keyboard', async () => {
    const user = userEvent.setup();
    renderSelect();

    await user.tab();
    await user.keyboard('{Enter}');
    await screen.findByRole('listbox');
    await waitFor(() =>
      expect(screen.getByRole('option', { name: 'Paid' })).toHaveFocus(),
    );
    await user.keyboard('{ArrowDown}');
    await waitFor(() =>
      expect(screen.getByRole('option', { name: 'Shipped' })).toHaveFocus(),
    );
    await user.keyboard('{Enter}');

    expect(onValueChange).toHaveBeenCalledExactlyOnceWith(
      'shipped',
      expect.anything(),
    );
  });

  test('names its groups and marks the options that are not available', async () => {
    const user = userEvent.setup();
    renderSelect();
    await user.click(screen.getByRole('combobox'));

    expect(
      await screen.findByRole('group', { name: 'Open orders' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Cancelled' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  test('does not open while it is disabled', async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    renderSelect(true);

    await user.click(screen.getByRole('combobox'));

    expect(screen.getByRole('combobox')).toBeDisabled();
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });
});

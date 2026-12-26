import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test, vi } from 'vitest';

import {
  NativeSelect,
  NativeSelectOptGroup,
  NativeSelectOption,
} from './native-select';

const onChange = vi.fn();

const renderSelect = (props: React.ComponentProps<typeof NativeSelect> = {}) =>
  render(
    <NativeSelect aria-label="Base" onChange={onChange} {...props}>
      <NativeSelectOption value="water">Water</NativeSelectOption>
      <NativeSelectOptGroup label="With alcohol">
        <NativeSelectOption value="brandy">Brandy</NativeSelectOption>
      </NativeSelectOptGroup>
    </NativeSelect>,
  );

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('NativeSelect', () => {
  test('changes to the chosen option', async () => {
    const user = userEvent.setup();
    renderSelect();
    const select = screen.getByRole('combobox', { name: 'Base' });
    expect(select).toHaveDisplayValue('Water');

    await user.selectOptions(select, 'Brandy');

    expect(select).toHaveValue('brandy');
    expect(onChange).toHaveBeenCalledOnce();
  });

  test('groups its options', () => {
    renderSelect();

    expect(
      screen.getByRole('group', { name: 'With alcohol' }),
    ).toHaveTextContent('Brandy');
  });

  test('cannot be changed while it is disabled', async () => {
    const user = userEvent.setup();
    renderSelect({ disabled: true });

    await user.selectOptions(screen.getByRole('combobox'), 'Brandy');

    expect(screen.getByRole('combobox')).toHaveValue('water');
    expect(onChange).not.toHaveBeenCalled();
  });
});

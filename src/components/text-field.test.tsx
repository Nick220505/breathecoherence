import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useForm } from 'react-hook-form';
import { afterEach, expect, test } from 'vitest';

import { TextField } from './text-field';

const SampleForm = () => {
  const form = useForm({ defaultValues: { stock: '' } });

  return (
    <form
      onSubmit={form.handleSubmit(() =>
        form.setError('stock', { message: 'Too low' }),
      )}
    >
      <TextField
        control={form.control}
        name="stock"
        type="number"
        label="Stock"
        description="Units in the store"
      />
      <button type="submit">Save</button>
    </form>
  );
};

afterEach(cleanup);

test('describes the field with its help text and then also with the error', async () => {
  const user = userEvent.setup();
  render(<SampleForm />);

  const input = screen.getByLabelText('Stock');
  expect(input).toHaveAttribute('type', 'number');
  expect(input).toHaveAccessibleDescription('Units in the store');
  expect(input).toBeValid();

  await user.type(input, '3');
  await user.click(screen.getByRole('button', { name: 'Save' }));

  expect(await screen.findByRole('alert')).toHaveTextContent('Too low');
  expect(input).toHaveValue(3);
  expect(input).toHaveAccessibleDescription('Units in the store Too low');
  expect(input).toBeInvalid();
});

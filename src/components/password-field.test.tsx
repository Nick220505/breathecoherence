import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useForm } from 'react-hook-form';
import { afterEach, expect, test } from 'vitest';

import { Form } from '@/components/ui/form';

import { PasswordField } from './password-field';

const SampleForm = () => {
  const form = useForm({ defaultValues: { password: '' } });

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(() =>
          form.setError('password', { message: 'Too short' }),
        )}
      >
        <PasswordField
          control={form.control}
          name="password"
          label="New password"
          autoComplete="new-password"
        />
        <button type="submit">Save</button>
      </form>
    </Form>
  );
};

afterEach(cleanup);

test('hides what is typed and connects the error to the field', async () => {
  const user = userEvent.setup();
  render(<SampleForm />);

  const input = screen.getByLabelText('New password');
  expect(input).toHaveAttribute('type', 'password');
  expect(input).toHaveAttribute('autocomplete', 'new-password');

  await user.type(input, 'abc');
  await user.click(screen.getByRole('button', { name: 'Save' }));

  expect(input).toHaveValue('abc');
  expect(input).toHaveAccessibleDescription('Too short');
  expect(input).toBeInvalid();
});

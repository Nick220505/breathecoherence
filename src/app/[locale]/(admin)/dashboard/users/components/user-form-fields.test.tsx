import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { FormProvider, useForm } from 'react-hook-form';
import { afterEach, describe, expect, test, vi } from 'vitest';

import type { CreateUser } from '@/features/users/validators';
import en from '@/messages/en.json';

import { UserFormFields } from './user-form-fields';

interface FormProps {
  hasPassword?: boolean;
  roleError?: string;
  onSave?: (user: CreateUser) => void;
}

const Form = ({ hasPassword, roleError, onSave = vi.fn() }: FormProps) => {
  const form = useForm<CreateUser>({
    defaultValues: { name: '', email: '', password: '', role: 'USER' },
    errors: roleError ? { role: { type: 'custom', message: roleError } } : {},
  });

  return (
    <NextIntlClientProvider locale="en" messages={en}>
      <FormProvider {...form}>
        <UserFormFields hasPassword={hasPassword} />
        <button onClick={() => onSave(form.getValues())}>Save</button>
      </FormProvider>
    </NextIntlClientProvider>
  );
};

afterEach(() => {
  cleanup();
});

describe('UserFormFields', () => {
  test('fills the account with what the person types and chooses', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    render(<Form hasPassword onSave={onSave} />);

    await user.type(screen.getByLabelText('User Name'), 'Alex');
    await user.type(screen.getByLabelText('Email'), 'alex@example.com');
    await user.type(screen.getByLabelText('Password'), 'safe-password');
    await user.click(screen.getByRole('combobox', { name: 'Role' }));
    await user.click(await screen.findByRole('option', { name: 'Therapist' }));
    await waitFor(() =>
      expect(screen.getByRole('combobox')).toHaveTextContent('Therapist'),
    );
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(onSave).toHaveBeenCalledWith({
      name: 'Alex',
      email: 'alex@example.com',
      password: 'safe-password',
      role: 'THERAPIST',
    });
  });

  test('offers every role by its name', async () => {
    const user = userEvent.setup();
    render(<Form />);
    expect(screen.getByRole('combobox')).toHaveTextContent('Customer');

    await user.click(screen.getByRole('combobox'));

    expect(
      (await screen.findAllByRole('option')).map(
        ({ textContent }) => textContent,
      ),
    ).toEqual(['Customer', 'Employee', 'Therapist', 'Admin']);
  });

  test('asks for a password only when the account is new', () => {
    const { rerender } = render(<Form />);
    expect(screen.queryByLabelText('Password')).not.toBeInTheDocument();

    rerender(<Form hasPassword />);

    expect(screen.getByLabelText('Password')).toHaveAttribute(
      'autocomplete',
      'new-password',
    );
  });

  test('connects the message of the role to its field', () => {
    render(<Form roleError="You cannot give this role" />);

    expect(screen.getByRole('combobox')).toBeInvalid();
    expect(screen.getByRole('combobox')).toHaveAccessibleDescription(
      'You cannot give this role',
    );
  });
});

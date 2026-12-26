import { zodResolver } from '@hookform/resolvers/zod';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { useForm } from 'react-hook-form';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { checkoutSchema, type Checkout } from '@/features/orders/validators';
import en from '@/messages/en.json';

import { ShippingFormFields } from './shipping-form-fields';

const validDetails: Checkout = {
  name: 'Test Buyer',
  email: 'buyer@example.com',
  address: '123 Main St',
  city: 'Austin',
  state: 'TX',
  postalCode: '78701',
  orderNotes: '',
};

const mockSubmit = vi.fn();

const TestForm = ({ defaultValues }: { defaultValues: Checkout }) => {
  const form = useForm<Checkout>({
    resolver: zodResolver(checkoutSchema),
    defaultValues,
  });

  return (
    <form onSubmit={(event) => void form.handleSubmit(mockSubmit)(event)}>
      <ShippingFormFields form={form} />
      <button type="submit">Send</button>
    </form>
  );
};

const renderForm = (overrides: Partial<Checkout> = {}) =>
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      <TestForm defaultValues={{ ...validDetails, ...overrides }} />
    </NextIntlClientProvider>,
  );

describe('ShippingFormFields', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  test.each([
    ['name', 'shipping name'],
    ['email', 'shipping email'],
    ['address', 'shipping street-address'],
    ['city', 'shipping address-level2'],
    ['state', 'shipping address-level1'],
    ['postalCode', 'shipping postal-code'],
  ])('lets the browser fill in %s', (name, autoComplete) => {
    const { container } = renderForm();

    expect(container.querySelector(`[name="${name}"]`)).toHaveAttribute(
      'autocomplete',
      autoComplete,
    );
  });

  test.each([
    ['FL', 'FL'],
    ['Florida', 'FL'],
    ['DC', 'DC'],
    ['District of Columbia', 'DC'],
  ])('sends the state when the browser fills in %s', async (text, state) => {
    const user = userEvent.setup();
    const { container } = renderForm({ state: '' });
    const stateInput = container.querySelector('input[name="state"]');
    if (!stateInput) throw new Error('The state input is missing');

    fireEvent.change(stateInput, { target: { value: text } });
    await user.click(screen.getByRole('button', { name: 'Send' }));

    expect(mockSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ state }),
      expect.anything(),
    );
  });

  test('connects the error with its field and moves there', async () => {
    const user = userEvent.setup();
    renderForm({ city: '' });

    await user.click(screen.getByRole('button', { name: 'Send' }));

    const city = screen.getByRole('textbox', { name: /city/i });
    await waitFor(() => expect(city).toBeInvalid());
    expect(city).toHaveAccessibleDescription();
    expect(city).toHaveFocus();
    expect(mockSubmit).not.toHaveBeenCalled();
  });

  test('announces the error and removes it when the field is corrected', async () => {
    const user = userEvent.setup();
    renderForm({ postalCode: '1' });

    await user.click(screen.getByRole('button', { name: 'Send' }));
    expect(await screen.findByRole('alert')).toBeInTheDocument();

    const postalCode = screen.getByRole('textbox', { name: /zip/i });
    await user.clear(postalCode);
    await user.type(postalCode, '78701');

    await waitFor(() =>
      expect(screen.queryByRole('alert')).not.toBeInTheDocument(),
    );
    expect(postalCode).toBeValid();
    expect(postalCode).not.toHaveAccessibleDescription();
  });

  test('moves to the state list when only the state is missing', async () => {
    const user = userEvent.setup();
    renderForm({ state: '' });

    await user.click(screen.getByRole('button', { name: 'Send' }));

    const state = screen.getByRole('combobox', { name: /state/i });
    await waitFor(() => expect(state).toHaveAccessibleDescription());
    expect(state).toHaveFocus();
  });
});

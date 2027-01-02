import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { FormProvider, useForm } from 'react-hook-form';
import { afterEach, describe, expect, test, vi } from 'vitest';

import type { Category } from '@/features/categories/schema';
import type {
  ProductForm,
  ProductFormInput,
} from '@/features/products/validators';
import en from '@/messages/en.json';

import { ProductFormFields } from './product-form-fields';

vi.mock('@/i18n/navigation', () => ({
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

const candles: Category = {
  id: 'category-1',
  name: 'Candles',
  description: 'Handmade candles.',
  slug: null,
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  updatedAt: new Date('2026-01-01T00:00:00.000Z'),
};
const stones: Category = { ...candles, id: 'category-2', name: 'Stones' };

const emptyProduct: ProductFormInput = {
  name: '',
  description: '',
  categoryId: '',
  image: '',
  price: '',
  stock: '',
  minStock: 5,
};

interface FormProps {
  categories: Category[];
  product?: ProductFormInput;
  errors?: Partial<Record<keyof ProductFormInput, string>>;
  onSave?: (product: ProductFormInput) => void;
}

const Form = ({
  categories,
  product = emptyProduct,
  errors = {},
  onSave = vi.fn(),
}: FormProps) => {
  const form = useForm<ProductFormInput, unknown, ProductForm>({
    defaultValues: product,
    errors: Object.fromEntries(
      Object.entries(errors).map(([field, message]) => [
        field,
        { type: 'custom', message },
      ]),
    ),
  });

  return (
    <NextIntlClientProvider locale="en" messages={en}>
      <FormProvider {...form}>
        <ProductFormFields
          categories={categories}
          isReadingImage={false}
          onReadingImageChange={vi.fn()}
        />
        <button onClick={() => onSave(form.getValues())}>Save</button>
      </FormProvider>
    </NextIntlClientProvider>
  );
};

afterEach(() => {
  cleanup();
});

describe('ProductFormFields', () => {
  test('fills the product with what the person types and chooses', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    render(<Form categories={[candles, stones]} onSave={onSave} />);

    await user.type(screen.getByLabelText('Product Name'), 'Rose quartz');
    await user.type(screen.getByLabelText('Description'), 'A pink stone.');
    await user.type(screen.getByLabelText('Price'), '12.50');
    await user.type(screen.getByLabelText('Stock'), '8');
    await user.click(screen.getByRole('combobox', { name: 'Category' }));
    await user.click(await screen.findByRole('option', { name: 'Stones' }));
    await waitFor(() =>
      expect(screen.getByRole('combobox')).toHaveTextContent('Stones'),
    );
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(onSave).toHaveBeenCalledWith({
      name: 'Rose quartz',
      description: 'A pink stone.',
      categoryId: 'category-2',
      image: '',
      price: '12.50',
      stock: '8',
      minStock: 5,
    });
  });

  test('explains what the minimum stock is for', () => {
    render(<Form categories={[candles]} />);

    expect(screen.getByLabelText('Minimum stock')).toHaveValue(5);
    expect(screen.getByLabelText('Minimum stock')).toHaveAccessibleDescription(
      'We alert the staff when the stock reaches this quantity or drops below it.',
    );
  });

  test('asks for a category again when the one of the product no longer exists', () => {
    render(
      <Form
        categories={[candles]}
        product={{ ...emptyProduct, categoryId: 'deleted-category' }}
      />,
    );

    expect(screen.getByRole('combobox')).toHaveTextContent('Select category');
  });

  test('says where to create the first category', () => {
    render(<Form categories={[]} />);

    expect(screen.getByRole('alert')).toHaveTextContent(
      'There are no categories yet',
    );
    expect(
      screen.getByRole('link', { name: 'Go to Categories' }),
    ).toHaveAttribute('href', '/dashboard/categories');
  });

  test('connects each message to its field', () => {
    render(
      <Form
        categories={[candles]}
        errors={{
          description: 'The description is too short',
          categoryId: 'Choose a category',
        }}
      />,
    );

    expect(screen.getByLabelText('Description')).toBeInvalid();
    expect(screen.getByLabelText('Description')).toHaveAccessibleDescription(
      'The description is too short',
    );
    expect(screen.getByRole('combobox')).toBeInvalid();
    expect(screen.getByRole('combobox')).toHaveAccessibleDescription(
      'Choose a category',
    );
    expect(screen.getByLabelText('Product Name')).toBeValid();
  });
});

import { useState } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useForm } from 'react-hook-form';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { Form } from '@/components/ui/form';
import { readProductImage } from '@/features/products/read-product-image';
import type {
  ProductForm,
  ProductFormInput,
} from '@/features/products/validators';

import { ProductImageField } from './product-image-field';

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => (
    <div data-testid="image" data-src={src} data-alt={alt} />
  ),
}));

vi.mock('@/features/products/read-product-image', () => ({
  readProductImage: vi.fn(),
}));

const ImageForm = () => {
  const form = useForm<ProductFormInput, unknown, ProductForm>({
    defaultValues: { imageBase64: '' },
  });
  const [isReadingImage, setIsReadingImage] = useState(false);

  return (
    <Form {...form}>
      <ProductImageField
        isReadingImage={isReadingImage}
        onReadingImageChange={setIsReadingImage}
      />
    </Form>
  );
};

const chooseFile = async (file: File) => {
  const user = userEvent.setup({ applyAccept: false });
  await user.upload(screen.getByLabelText('image'), file);
};

const buildFile = (type: string, size = 100) => {
  const file = new File(['image'], 'photo', { type });
  Object.defineProperty(file, 'size', { value: size });
  return file;
};

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe('ProductImageField', () => {
  test('shows the photo and lets the person remove it', async () => {
    vi.mocked(readProductImage).mockResolvedValue(
      'data:image/webp;base64,AAAA',
    );
    render(<ImageForm />);

    await chooseFile(buildFile('image/jpeg', 6 * 1024 * 1024));

    expect(await screen.findByTestId('image')).toHaveAttribute(
      'data-src',
      'data:image/webp;base64,AAAA',
    );

    await userEvent.click(screen.getByRole('button', { name: 'removeImage' }));

    expect(screen.queryByTestId('image')).not.toBeInTheDocument();
  });

  test.each([
    ['invalidType', buildFile('image/gif')],
    ['tooLarge', buildFile('image/png', 10 * 1024 * 1024 + 1)],
  ])('explains %s as soon as the file is chosen', async (message, file) => {
    render(<ImageForm />);

    await chooseFile(file);

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(readProductImage).not.toHaveBeenCalled();
  });

  test('explains that a broken file cannot be read', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.mocked(readProductImage).mockRejectedValue(new Error('Broken file'));
    render(<ImageForm />);

    await chooseFile(buildFile('image/png'));

    expect(await screen.findByText('unreadable')).toBeInTheDocument();
  });
});

import { render, screen, cleanup, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi, afterEach, beforeEach } from 'vitest';

import type { ProductWithCategory } from '@/features/products/types';

import { EditProductDialog } from './edit-product-dialog';

const { mockRefresh, translate } = vi.hoisted(() => ({
  mockRefresh: vi.fn(),
  translate: Object.assign((key: string) => key, { has: () => true }),
}));

vi.mock('next-intl', () => ({
  useLocale: () => 'en',
  useTranslations: () => translate,
}));

vi.mock('@/i18n/navigation', () => ({
  Link: ({ children }: { children: string }) => <a>{children}</a>,
  useRouter: () => ({ refresh: mockRefresh }),
}));

global.fetch = vi.fn();

beforeEach(() => {
  vi.mocked(fetch).mockResolvedValueOnce(Response.json([]));
});

afterEach(() => {
  cleanup();
  vi.mocked(fetch).mockReset();
  vi.clearAllMocks();
});

describe('EditProductDialog', () => {
  const product: ProductWithCategory = {
    id: '1',
    name: 'Lavender candle',
    description: 'A handmade lavender candle.',
    priceCents: 1_234,
    stock: 5,
    minStock: 5,
    isActive: true,
    imageUrl: null,
    categoryId: 'cat1',
    category: {
      id: 'cat1',
      name: 'Candles',
      description: 'Handmade candles.',
      slug: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const saveProduct = async (response: Response) => {
    vi.mocked(fetch).mockResolvedValueOnce(response);
    await userEvent.click(screen.getByRole('button', { name: 'edit' }));
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
  };

  const getSentData = () => {
    const [, request] = vi.mocked(fetch).mock.calls[1];
    return JSON.parse(String(request?.body));
  };

  test('does not send the stock when it was not changed', async () => {
    render(<EditProductDialog product={product} open />);

    await saveProduct(Response.json(product));

    expect(getSentData()).toMatchObject({ priceCents: 1_234, minStock: 5 });
    expect(getSentData()).not.toHaveProperty('stock');
    expect(getSentData()).not.toHaveProperty('stockChange');
  });

  test('sends the new stock with the stock that was on screen', async () => {
    render(<EditProductDialog product={product} open />);
    await userEvent.clear(screen.getByLabelText('stock'));
    await userEvent.type(screen.getByLabelText('stock'), '20');
    await userEvent.clear(screen.getByLabelText('minStock'));
    await userEvent.type(screen.getByLabelText('minStock'), '8');

    await saveProduct(Response.json(product));

    expect(getSentData()).toMatchObject({
      stockChange: { from: 5, to: 20 },
      minStock: 8,
    });
  });

  const productWithPhoto = {
    ...product,
    imageUrl: 'https://store.public.blob.vercel-storage.com/products/a.webp',
  };

  test('does not send the photo when it was not changed', async () => {
    render(<EditProductDialog product={productWithPhoto} open />);

    await saveProduct(Response.json(productWithPhoto));

    expect(getSentData()).not.toHaveProperty('image');
  });

  test('sends an empty photo when it was removed', async () => {
    render(<EditProductDialog product={productWithPhoto} open />);
    await userEvent.click(screen.getByRole('button', { name: 'removeImage' }));

    await saveProduct(Response.json(product));

    expect(getSentData()).toMatchObject({ image: null });
  });

  test('explains that the stock changed and refreshes the table', async () => {
    const onOpenChange = vi.fn();
    render(
      <EditProductDialog product={product} open onOpenChange={onOpenChange} />,
    );

    await saveProduct(
      Response.json(
        { error: 'Conflict', errorCode: 'ProductStockChangedError' },
        { status: 409 },
      ),
    );

    expect(
      await screen.findByText('ProductStockChangedError'),
    ).toBeInTheDocument();
    expect(mockRefresh).toHaveBeenCalledTimes(1);
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  test('saves the product in cents, closes the dialog and refreshes the table', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    vi.mocked(fetch).mockResolvedValueOnce(Response.json(product));
    render(
      <EditProductDialog product={product} open onOpenChange={onOpenChange} />,
    );

    await user.click(screen.getByRole('button', { name: 'edit' }));

    await waitFor(() => expect(mockRefresh).toHaveBeenCalledTimes(1));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(fetch).toHaveBeenLastCalledWith(
      '/api/products/1?locale=en',
      expect.objectContaining({
        method: 'PUT',
        body: expect.stringContaining('"priceCents":1234'),
      }),
    );
  });
});

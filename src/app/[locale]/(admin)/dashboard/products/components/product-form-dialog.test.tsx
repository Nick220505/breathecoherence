import { render, screen, cleanup, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi, afterEach, beforeEach } from 'vitest';

import { DEFAULT_MIN_STOCK } from '@/features/products/constants';
import type { ProductWithCategory } from '@/features/products/types';

import { ProductFormDialog } from './product-form-dialog';

const { mockRefresh, translate } = vi.hoisted(() => ({
  mockRefresh: vi.fn(),
  translate: Object.assign((key: string) => key, { has: () => true }),
}));

vi.mock('next-intl', () => ({
  useLocale: () => 'en',
  useTranslations: () => translate,
}));

vi.mock('@/i18n/navigation', () => ({
  Link: ({ href, children }: { href: string; children: string }) => (
    <a href={href}>{children}</a>
  ),
  useRouter: () => ({ refresh: mockRefresh }),
}));

global.fetch = vi.fn();

afterEach(() => {
  cleanup();
  vi.mocked(fetch).mockReset();
  vi.clearAllMocks();
});

describe('ProductFormDialog for a new product', () => {
  test('explains every missing field and sends nothing', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(Response.json([]));
    render(<ProductFormDialog open />);

    await userEvent.click(screen.getByRole('button', { name: 'create.save' }));

    for (const field of [
      'name',
      'description',
      'categoryId',
      'price',
      'stock',
    ]) {
      expect(
        await screen.findByText(`validation.${field}`),
      ).toBeInTheDocument();
    }
    expect(screen.queryByText('validation.minStock')).not.toBeInTheDocument();
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  test('says that a category is needed when there is none', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(Response.json([]));
    render(<ProductFormDialog open />);

    expect(await screen.findByText('noCategories')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'goToCategories' }),
    ).toHaveAttribute('href', '/dashboard/categories');
  });

  test('does not ask for a category while there are some', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      Response.json([{ id: 'cat-1', name: 'Candles' }]),
    );
    render(<ProductFormDialog open />);

    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));

    expect(screen.queryByText('noCategories')).not.toBeInTheDocument();
  });

  test('sends the new product with its stock and no photo', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    vi.mocked(fetch)
      .mockResolvedValueOnce(Response.json([{ id: 'cat-1', name: 'Candles' }]))
      .mockResolvedValueOnce(
        Response.json({ id: '1', name: 'Lavender candle' }, { status: 201 }),
      );
    render(<ProductFormDialog open onOpenChange={onOpenChange} />);
    await user.type(screen.getByLabelText('name'), 'Lavender candle');
    await user.type(
      screen.getByLabelText('description'),
      'A handmade lavender candle.',
    );
    await user.type(screen.getByLabelText('price'), '12.34');
    await user.type(screen.getByLabelText('stock'), '5');
    await user.click(screen.getByRole('combobox'));
    await user.click(await screen.findByRole('option', { name: 'Candles' }));

    await user.click(screen.getByRole('button', { name: 'create.save' }));

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    const [url, request] = vi.mocked(fetch).mock.calls[1];
    expect([url, request?.method]).toEqual(['/api/products?locale=en', 'POST']);
    expect(JSON.parse(String(request?.body))).toEqual({
      name: 'Lavender candle',
      description: 'A handmade lavender candle.',
      categoryId: 'cat-1',
      priceCents: 1_234,
      stock: 5,
      minStock: DEFAULT_MIN_STOCK,
      image: null,
    });
    expect(mockRefresh).toHaveBeenCalledTimes(1);
  });
});

describe('ProductFormDialog for an existing product', () => {
  beforeEach(() => {
    vi.mocked(fetch).mockResolvedValueOnce(Response.json([]));
  });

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
    await userEvent.click(screen.getByRole('button', { name: 'edit.save' }));
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
  };

  const getSentData = () => {
    const [, request] = vi.mocked(fetch).mock.calls[1];
    return JSON.parse(String(request?.body));
  };

  test('never shows the id of a category that did not load', async () => {
    render(<ProductFormDialog product={product} open />);
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));

    expect(screen.getByRole('combobox')).not.toHaveTextContent('cat1');
  });

  test('does not send the stock when it was not changed', async () => {
    render(<ProductFormDialog product={product} open />);

    await saveProduct(Response.json(product));

    expect(getSentData()).toMatchObject({ priceCents: 1_234, minStock: 5 });
    expect(getSentData()).not.toHaveProperty('stock');
    expect(getSentData()).not.toHaveProperty('stockChange');
  });

  test('sends the new stock with the stock that was on screen', async () => {
    render(<ProductFormDialog product={product} open />);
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
    render(<ProductFormDialog product={productWithPhoto} open />);

    await saveProduct(Response.json(productWithPhoto));

    expect(getSentData()).not.toHaveProperty('image');
  });

  test('sends an empty photo when it was removed', async () => {
    render(<ProductFormDialog product={productWithPhoto} open />);
    await userEvent.click(screen.getByRole('button', { name: 'removeImage' }));

    await saveProduct(Response.json(product));

    expect(getSentData()).toMatchObject({ image: null });
  });

  test('explains that the stock changed and refreshes the table', async () => {
    const onOpenChange = vi.fn();
    render(
      <ProductFormDialog product={product} open onOpenChange={onOpenChange} />,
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
      <ProductFormDialog product={product} open onOpenChange={onOpenChange} />,
    );

    await user.click(screen.getByRole('button', { name: 'edit.save' }));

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

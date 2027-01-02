import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi, afterEach } from 'vitest';

import type { LocalizedProduct } from '@/features/products/types';

import { ProductTable } from './product-table';

class ResizeObserverMock {
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
}
global.ResizeObserver = ResizeObserverMock;

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: { count: number }) =>
    values ? `${key}:${values.count}` : key,
  useLocale: () => 'en',
}));

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => (
    <div data-testid="image-mock" data-src={src} data-alt={alt}>
      Image
    </div>
  ),
}));

vi.mock('./delete-product-dialog', () => ({
  DeleteProductDialog: ({
    open,
    onOpenChange,
  }: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
  }) => (
    <div data-testid="delete-product-dialog">
      <div>Dialog open: {open.toString()}</div>
      <button onClick={() => onOpenChange(false)}>Close</button>
    </div>
  ),
}));

vi.mock('./product-status-dialog', () => ({
  ProductStatusDialog: ({ product }: { product: { name: string } }) => (
    <div data-testid="product-status-dialog">{product.name}</div>
  ),
}));

vi.mock('./product-form-dialog', () => ({
  ProductFormDialog: ({
    open,
    onOpenChange,
  }: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
  }) => (
    <div data-testid="product-form-dialog">
      <div>Dialog open: {open.toString()}</div>
      <button onClick={() => onOpenChange(false)}>Close</button>
    </div>
  ),
}));

afterEach(() => {
  cleanup();
});

describe('ProductTable', () => {
  const mockProducts: LocalizedProduct[] = [
    {
      id: '1',
      name: 'Product A',
      description: 'Description A',
      priceCents: 1_000,
      stock: 15,
      minStock: 5,
      isActive: true,
      imageUrl: 'https://store.public.blob.vercel-storage.com/products/a.webp',
      categoryId: 'cat1',
      category: {
        id: 'cat1',
        name: 'Category A',
        defaultName: 'Category A',
        description: '',
        slug: null,
        createdAt: new Date('2024-01-01'),
        updatedAt: new Date('2024-01-01'),
      },
      createdAt: new Date('2024-01-01'),
      updatedAt: new Date('2024-01-01'),
    },
    {
      id: '2',
      name: 'Product B',
      description: 'Description B',
      priceCents: 2_000,
      stock: 0,
      minStock: 5,
      isActive: true,
      imageUrl: null,
      categoryId: 'cat2',
      category: {
        id: 'cat2',
        name: 'Category B',
        defaultName: 'Category B',
        description: '',
        slug: null,
        createdAt: new Date('2024-01-02'),
        updatedAt: new Date('2024-01-02'),
      },
      createdAt: new Date('2024-01-02'),
      updatedAt: new Date('2024-01-02'),
    },
  ];

  test('renders table with products', () => {
    render(
      <ProductTable
        products={mockProducts}
        categories={[]}
        canChangeStatus
        canDelete
      />,
    );

    expect(screen.getByText('Product A')).toBeInTheDocument();
    expect(screen.getByText('Product B')).toBeInTheDocument();
    expect(screen.getByText('$10.00')).toBeInTheDocument();
    expect(screen.getByText('$20.00')).toBeInTheDocument();
  });

  test('shows the photo of a product or a drawing when it has none', () => {
    render(
      <ProductTable
        products={mockProducts}
        categories={[]}
        canChangeStatus
        canDelete
      />,
    );

    expect(
      screen
        .getAllByTestId('image-mock')
        .map((image) => image.getAttribute('data-src'))
        .toSorted(),
    ).toEqual(['https://store.public.blob.vercel-storage.com/products/a.webp']);
    expect(document.querySelectorAll('td > div > svg')).toHaveLength(
      mockProducts.length - 1,
    );
  });

  test('shows out of stock badge for zero stock', () => {
    render(
      <ProductTable
        products={mockProducts}
        categories={[]}
        canChangeStatus
        canDelete
      />,
    );

    expect(screen.getByText('outOfStock')).toBeInTheDocument();
  });

  test('toggles stock order between lowest and highest first', async () => {
    const user = userEvent.setup();
    render(
      <ProductTable
        products={mockProducts}
        categories={[]}
        canChangeStatus
        canDelete
      />,
    );

    let cells = screen.getAllByRole('cell');

    expect(cells[1]).toHaveTextContent('Product B');
    expect(cells[10]).toHaveTextContent('Product A');

    await user.click(screen.getByRole('button', { name: 'sortStock' }));

    cells = screen.getAllByRole('cell');
    expect(cells[1]).toHaveTextContent('Product A');
    expect(cells[10]).toHaveTextContent('Product B');
  });

  test('opens edit dialog when edit button is clicked', async () => {
    const user = userEvent.setup();
    render(
      <ProductTable
        products={mockProducts}
        categories={[]}
        canChangeStatus
        canDelete
      />,
    );

    await user.click(screen.getAllByRole('button', { name: 'editTooltip' })[0]);

    expect(screen.getByTestId('product-form-dialog')).toBeInTheDocument();
  });

  test('opens delete dialog when delete button is clicked', async () => {
    const user = userEvent.setup();
    render(
      <ProductTable
        products={mockProducts}
        categories={[]}
        canChangeStatus
        canDelete
      />,
    );

    await user.click(
      screen.getAllByRole('button', { name: 'deleteTooltip' })[0],
    );

    expect(screen.getByTestId('delete-product-dialog')).toBeInTheDocument();
  });

  test('shows the stock state with the minimum of every product', () => {
    render(
      <ProductTable
        products={[
          { ...mockProducts[0], stock: 15, minStock: 20 },
          { ...mockProducts[1], stock: 6, minStock: 5 },
        ]}
        categories={[]}
        canChangeStatus
        canDelete
      />,
    );

    expect(screen.getByText('lowStockWithCount:15')).toBeInTheDocument();
    expect(screen.getByText('inStockWithCount:6')).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: '20' })).toBeInTheDocument();
  });

  test('marks an inactive product and lets an administrator activate it', async () => {
    const user = userEvent.setup();
    render(
      <ProductTable
        products={[{ ...mockProducts[0], isActive: false }, mockProducts[1]]}
        categories={[]}
        canChangeStatus
        canDelete
      />,
    );

    expect(screen.getAllByText('inactive')).toHaveLength(1);
    expect(
      screen.getByRole('button', { name: 'deactivateTooltip' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'activateTooltip' }));

    expect(screen.getByTestId('product-status-dialog')).toHaveTextContent(
      'Product A',
    );
  });

  test('explains that there are no products yet', () => {
    render(
      <ProductTable products={[]} categories={[]} canChangeStatus canDelete />,
    );

    expect(screen.getByText('empty')).toBeInTheDocument();
  });

  test('lets staff who cannot delete products edit them', () => {
    render(
      <ProductTable
        products={mockProducts}
        categories={[]}
        canChangeStatus={false}
        canDelete={false}
      />,
    );

    expect(screen.getAllByRole('button', { name: 'editTooltip' })).toHaveLength(
      mockProducts.length,
    );
    expect(
      screen.queryByRole('button', { name: 'deleteTooltip' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'deactivateTooltip' }),
    ).not.toBeInTheDocument();
  });
});

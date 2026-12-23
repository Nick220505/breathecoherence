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
  useTranslations: () => (key: string) => key,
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

vi.mock('./edit-product-dialog', () => ({
  EditProductDialog: ({
    open,
    onOpenChange,
  }: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
  }) => (
    <div data-testid="edit-product-dialog">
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
      imageBase64: 'data:image/png;base64,test',
      categoryId: 'cat1',
      category: {
        id: 'cat1',
        name: 'Category A',
        defaultName: 'Category A',
        description: '',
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
      imageBase64: '',
      categoryId: 'cat2',
      category: {
        id: 'cat2',
        name: 'Category B',
        defaultName: 'Category B',
        description: '',
        createdAt: new Date('2024-01-02'),
        updatedAt: new Date('2024-01-02'),
      },
      createdAt: new Date('2024-01-02'),
      updatedAt: new Date('2024-01-02'),
    },
  ];

  test('renders table with products', () => {
    render(<ProductTable products={mockProducts} canDeleteProducts />);

    expect(screen.getByText('Product A')).toBeInTheDocument();
    expect(screen.getByText('Product B')).toBeInTheDocument();
    expect(screen.getByText('$10.00')).toBeInTheDocument();
    expect(screen.getByText('$20.00')).toBeInTheDocument();
  });

  test('shows out of stock badge for zero stock', () => {
    render(<ProductTable products={mockProducts} canDeleteProducts />);

    expect(screen.getByText('outOfStock')).toBeInTheDocument();
  });

  test('toggles stock order between lowest and highest first', async () => {
    const user = userEvent.setup();
    render(<ProductTable products={mockProducts} canDeleteProducts />);

    let cells = screen.getAllByRole('cell');

    expect(cells[1]).toHaveTextContent('Product B');
    expect(cells[9]).toHaveTextContent('Product A');

    await user.click(screen.getByRole('button', { name: 'sortStock' }));

    cells = screen.getAllByRole('cell');
    expect(cells[1]).toHaveTextContent('Product A');
    expect(cells[9]).toHaveTextContent('Product B');
  });

  test('opens edit dialog when edit button is clicked', async () => {
    const user = userEvent.setup();
    render(<ProductTable products={mockProducts} canDeleteProducts />);

    await user.click(screen.getAllByRole('button', { name: 'editTooltip' })[0]);

    expect(screen.getByTestId('edit-product-dialog')).toBeInTheDocument();
  });

  test('opens delete dialog when delete button is clicked', async () => {
    const user = userEvent.setup();
    render(<ProductTable products={mockProducts} canDeleteProducts />);

    await user.click(
      screen.getAllByRole('button', { name: 'deleteTooltip' })[0],
    );

    expect(screen.getByTestId('delete-product-dialog')).toBeInTheDocument();
  });

  test('lets staff who cannot delete products edit them', () => {
    render(<ProductTable products={mockProducts} canDeleteProducts={false} />);

    expect(screen.getAllByRole('button', { name: 'editTooltip' })).toHaveLength(
      mockProducts.length,
    );
    expect(
      screen.queryByRole('button', { name: 'deleteTooltip' }),
    ).not.toBeInTheDocument();
  });
});

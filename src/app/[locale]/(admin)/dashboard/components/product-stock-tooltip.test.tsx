import { render, screen, cleanup } from '@testing-library/react';
import { describe, expect, test, vi, afterEach } from 'vitest';

import { ProductStockTooltip } from './product-stock-tooltip';

global.ResizeObserver = vi.fn().mockImplementation(() => ({
  observe: vi.fn(),
  unobserve: vi.fn(),
  disconnect: vi.fn(),
}));

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

afterEach(() => {
  cleanup();
});

describe('ProductStockTooltip', () => {
  test('renders nothing when not active', () => {
    const { container } = render(
      <ProductStockTooltip active={false} payload={[]} />,
    );

    expect(container.firstChild).toBeNull();
  });

  test('renders tooltip with payload', () => {
    const mockPayload = [
      {
        payload: {
          id: '1',
          name: 'Product A',
          stock: 15,
          minStock: 5,
        },
      },
    ];

    render(<ProductStockTooltip active={true} payload={mockPayload} />);

    expect(screen.getByText('Product A')).toBeInTheDocument();
    expect(screen.getByText('inStock')).toBeInTheDocument();
  });

  test('shows out of stock when stock is 0', () => {
    const mockPayload = [
      {
        payload: {
          id: '1',
          name: 'Product A',
          stock: 0,
          minStock: 5,
        },
      },
    ];

    render(<ProductStockTooltip active={true} payload={mockPayload} />);

    expect(screen.getByText('outOfStock')).toBeInTheDocument();
  });

  test('shows low stock when stock is at its own minimum', () => {
    const mockPayload = [
      {
        payload: {
          id: '1',
          name: 'Product A',
          stock: 15,
          minStock: 15,
        },
      },
    ];

    render(<ProductStockTooltip active={true} payload={mockPayload} />);

    expect(screen.getByText('lowStock')).toBeInTheDocument();
  });
});

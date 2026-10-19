import '@testing-library/jest-dom/vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { describe, expect, test, afterEach, vi } from 'vitest';

import { StoreContent } from './store-content';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

vi.mock('./product/custom-blend-card', () => ({
  CustomBlendCard: () => (
    <div data-testid="custom-blend-card">Custom Blend</div>
  ),
}));

vi.mock('./product/product-card', () => ({
  ProductCard: () => <div data-testid="product-card">Product</div>,
}));

vi.mock('./product/product-skeleton', () => ({
  ProductSkeleton: () => <div data-testid="product-skeleton">Skeleton</div>,
}));

afterEach(() => {
  cleanup();
});

describe('StoreContent', () => {
  test('renders skeletons when loading', () => {
    render(<StoreContent products={[]} category="" isLoading />);

    expect(screen.getAllByTestId('product-skeleton')).toHaveLength(6);
  });

  test('renders skeletons when loading and category is Flower Essence', () => {
    render(<StoreContent products={[]} category="Flower Essence" isLoading />);

    expect(screen.getAllByTestId('product-skeleton')).toHaveLength(6);
  });

  test('renders skeletons when loading and category is not Flower Essence', () => {
    render(<StoreContent products={[]} category="Other" isLoading />);

    expect(screen.getAllByTestId('product-skeleton')).toHaveLength(5);
  });

  test('renders empty state when no products and not showing custom blend', () => {
    render(<StoreContent products={[]} category="Other" isLoading={false} />);

    expect(screen.getByText('noProducts')).toBeInTheDocument();
    expect(screen.getByText('tryAdjusting')).toBeInTheDocument();
  });

  test('renders custom blend card when no category', () => {
    const mockProducts = [
      {
        id: '1',
        name: 'Product 1',
        description: 'Description',
        priceCents: 10_000,
        stock: 10,
        categoryId: '1',
        category: null,
        imageBase64: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];

    render(
      <StoreContent products={mockProducts} category="" isLoading={false} />,
    );

    expect(screen.getByTestId('custom-blend-card')).toBeInTheDocument();
  });

  test('renders custom blend card when category is Flower Essence', () => {
    const mockProducts = [
      {
        id: '1',
        name: 'Product 1',
        description: 'Description',
        priceCents: 10_000,
        stock: 10,
        categoryId: '1',
        category: null,
        imageBase64: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];

    render(
      <StoreContent
        products={mockProducts}
        category="Flower Essence"
        isLoading={false}
      />,
    );

    expect(screen.getByTestId('custom-blend-card')).toBeInTheDocument();
  });

  test('renders product cards', () => {
    const mockProducts = [
      {
        id: '1',
        name: 'Product 1',
        description: 'Description',
        priceCents: 10_000,
        stock: 10,
        categoryId: '1',
        category: null,
        imageBase64: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: '2',
        name: 'Product 2',
        description: 'Description',
        priceCents: 20_000,
        stock: 20,
        categoryId: '1',
        category: null,
        imageBase64: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];

    render(
      <StoreContent products={mockProducts} category="" isLoading={false} />,
    );

    expect(screen.getAllByTestId('product-card')).toHaveLength(2);
  });
});

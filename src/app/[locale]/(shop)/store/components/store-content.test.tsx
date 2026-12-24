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

const buildCategory = (slug: string | null) => ({
  id: 'category-1',
  name: 'Any name',
  description: 'Any description',
  slug,
  createdAt: new Date(),
  updatedAt: new Date(),
});

describe('StoreContent', () => {
  test('renders skeletons when loading', () => {
    render(<StoreContent products={[]} isLoading />);

    expect(screen.getAllByTestId('product-skeleton')).toHaveLength(6);
  });

  test('renders skeletons when loading and category is Flower Essence', () => {
    render(
      <StoreContent
        products={[]}
        category={buildCategory('flower-essence')}
        isLoading
      />,
    );

    expect(screen.getAllByTestId('product-skeleton')).toHaveLength(6);
  });

  test('renders skeletons when loading and category is not Flower Essence', () => {
    render(
      <StoreContent products={[]} category={buildCategory(null)} isLoading />,
    );

    expect(screen.getAllByTestId('product-skeleton')).toHaveLength(5);
  });

  test('renders empty state when no products and not showing custom blend', () => {
    render(
      <StoreContent
        products={[]}
        category={buildCategory(null)}
        isLoading={false}
      />,
    );

    expect(screen.getByText('noProducts')).toBeInTheDocument();
    expect(screen.getByText('tryAdjusting')).toBeInTheDocument();
  });

  test('explains that there are no products next to the custom blend card', () => {
    render(<StoreContent products={[]} isLoading={false} />);

    expect(screen.getByTestId('custom-blend-card')).toBeInTheDocument();
    expect(screen.getByText('noProducts')).toBeInTheDocument();
  });

  test('renders custom blend card when no category', () => {
    const mockProducts = [
      {
        id: '1',
        name: 'Product 1',
        description: 'Description',
        priceCents: 10_000,
        stock: 10,
        minStock: 5,
        isActive: true,
        categoryId: '1',
        category: null,
        imageBase64: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];

    render(<StoreContent products={mockProducts} isLoading={false} />);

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
        minStock: 5,
        isActive: true,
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
        category={buildCategory('flower-essence')}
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
        minStock: 5,
        isActive: true,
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
        minStock: 5,
        isActive: true,
        categoryId: '1',
        category: null,
        imageBase64: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];

    render(<StoreContent products={mockProducts} isLoading={false} />);

    expect(screen.getAllByTestId('product-card')).toHaveLength(2);
  });
});

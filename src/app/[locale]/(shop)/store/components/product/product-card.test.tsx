import '@testing-library/jest-dom/vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { describe, expect, test, afterEach, vi } from 'vitest';

import { ProductCard } from './product-card';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => 'en',
}));

vi.mock('@/i18n/navigation', () => ({
  Link: ({ children, href }: { children: React.ReactNode; href: unknown }) => (
    <a href={String(href)}>{children}</a>
  ),
}));

vi.mock('@/lib/utils', () => ({
  cn: (...classes: (string | undefined)[]) => classes.filter(Boolean).join(' '),
}));

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => (
    <div data-testid="mock-image" data-src={src} data-alt={alt} />
  ),
}));

vi.mock('@/components/ui/stock-status-badge', () => ({
  StockStatusBadge: ({ stock }: { stock: number }) => (
    <span data-testid="stock-badge">Stock: {stock}</span>
  ),
}));

afterEach(() => {
  cleanup();
});

describe('ProductCard', () => {
  const mockProduct = {
    id: 'test-id',
    name: 'Test Product',
    description: 'Test description',
    priceCents: 2_999,
    stock: 10,
    imageBase64: '',
    categoryId: 'cat-1',
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  test('renders product card with product details', () => {
    render(
      <ProductCard
        product={mockProduct}
        index={0}
        categoryName="Flower Essence"
      />,
    );

    expect(screen.getByText('Test Product')).toBeInTheDocument();
    expect(screen.getByText('Test description')).toBeInTheDocument();
    expect(screen.getByText('$29.99')).toBeInTheDocument();
  });

  test('renders view details button', () => {
    render(
      <ProductCard
        product={mockProduct}
        index={0}
        categoryName="Flower Essence"
      />,
    );

    expect(screen.getByText('viewDetails')).toBeInTheDocument();
  });

  test('disables button when out of stock', () => {
    const outOfStockProduct = { ...mockProduct, stock: 0 };
    render(
      <ProductCard
        product={outOfStockProduct}
        index={0}
        categoryName="Flower Essence"
      />,
    );

    const button = screen.getByText('viewDetails');
    expect(button).toBeDisabled();
  });
});

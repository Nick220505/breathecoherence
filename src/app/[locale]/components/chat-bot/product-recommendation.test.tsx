import '@testing-library/jest-dom/vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { describe, expect, test, afterEach, vi } from 'vitest';

import { ProductRecommendation } from './product-recommendation';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => 'en',
}));

vi.mock('@/i18n/navigation', () => ({
  Link: ({ children, href }: { children: React.ReactNode; href: unknown }) => (
    <a href={String(href)}>{children}</a>
  ),
}));

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => (
    <div data-testid="mock-image" data-src={src} data-alt={alt} />
  ),
}));

afterEach(() => {
  cleanup();
});

describe('ProductRecommendation', () => {
  test('renders product name', () => {
    const mockProduct = {
      id: '1',
      name: 'Test Product',
      priceCents: 10_000,
      imageBase64: null,
      category: undefined,
    };

    render(<ProductRecommendation product={mockProduct} />);

    expect(screen.getByText('Test Product')).toBeInTheDocument();
  });

  test('renders product price', () => {
    const mockProduct = {
      id: '1',
      name: 'Test Product',
      priceCents: 10_000,
      imageBase64: null,
      category: undefined,
    };

    render(<ProductRecommendation product={mockProduct} />);

    expect(screen.getByText('$100.00')).toBeInTheDocument();
  });

  test('renders view details button', () => {
    const mockProduct = {
      id: '1',
      name: 'Test Product',
      priceCents: 10_000,
      imageBase64: null,
      category: undefined,
    };

    render(<ProductRecommendation product={mockProduct} />);

    expect(screen.getByText('viewDetails')).toBeInTheDocument();
  });

  test('renders product image placeholder', () => {
    const mockProduct = {
      id: '1',
      name: 'Test Product',
      priceCents: 10_000,
      imageBase64: null,
      category: undefined,
    };

    render(<ProductRecommendation product={mockProduct} />);

    const image = screen.getByTestId('mock-image');
    expect(image).toBeInTheDocument();
    expect(image).toHaveAttribute('data-alt', 'Test Product');
  });
});

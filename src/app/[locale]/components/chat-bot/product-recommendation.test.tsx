import { render, screen, cleanup } from '@testing-library/react';
import { describe, expect, test, afterEach, vi } from 'vitest';

import type { RecommendedProduct } from '@/features/chat/types';

import { ProductRecommendation } from './product-recommendation';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => 'en',
}));

vi.mock('@/i18n/navigation', () => ({
  Link: ({
    children,
    href,
    ...props
  }: Omit<React.ComponentProps<'a'>, 'href'> & { href: unknown }) => (
    <a {...props} href={String(href)}>
      {children}
    </a>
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

const product: RecommendedProduct = {
  id: '1',
  name: 'Test Product',
  priceCents: 10_000,
  stock: 5,
  imageUrl: null,
  category: null,
};

describe('ProductRecommendation', () => {
  test('is one link with the name and the price of the product', () => {
    const { container } = render(<ProductRecommendation product={product} />);

    expect(screen.getByText('Test Product')).toBeInTheDocument();
    expect(screen.getByText('$100.00')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'viewDetails: Test Product' }),
    ).toBeInTheDocument();
    expect(container.querySelector('svg')).toBeInTheDocument();
    expect(screen.queryByText('outOfStock')).not.toBeInTheDocument();
  });

  test('shows the photo of the product', () => {
    render(
      <ProductRecommendation
        product={{ ...product, imageUrl: '/photos/a.webp' }}
      />,
    );

    expect(screen.getByTestId('mock-image')).toHaveAttribute(
      'data-src',
      '/photos/a.webp',
    );
  });

  test('marks a sold-out product', () => {
    render(<ProductRecommendation product={{ ...product, stock: 0 }} />);

    expect(screen.getByText('outOfStock')).toBeInTheDocument();
  });
});

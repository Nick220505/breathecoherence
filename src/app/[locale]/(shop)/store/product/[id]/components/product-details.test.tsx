import { render, screen, cleanup } from '@testing-library/react';
import { describe, expect, test, vi, afterEach } from 'vitest';

import { ProductDetails } from './product-details';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => 'en',
}));

vi.mock('@/components/providers/cart-provider', () => ({
  useCart: () => ({
    addToCart: vi.fn(),
    canAddToCart: () => true,
  }),
}));

vi.mock('@/components/ui/add-to-cart-button', () => ({
  AddToCartButton: () => <button data-testid="add-to-cart">Add to Cart</button>,
}));

vi.mock('@/components/ui/stock-status-badge', () => ({
  StockStatusBadge: () => <div data-testid="stock-badge">In Stock</div>,
}));

vi.mock('next/image', () => ({
  default: () => <div data-testid="next-image" />,
}));

vi.mock('@/i18n/navigation', () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
}));

describe('ProductDetails', () => {
  afterEach(() => {
    cleanup();
  });

  test('renders product details', () => {
    const product = {
      id: '1',
      name: 'Test Product',
      description: 'Test description',
      categoryId: 'cat1',
      priceCents: 1_000,
      stock: 5,
      minStock: 5,
      isActive: true,
      imageBase64: '',
      createdAt: new Date(),
      updatedAt: new Date(),
      category: {
        id: 'cat1',
        name: 'Category',
        defaultName: 'Category',
        description: '',
        slug: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    };
    render(<ProductDetails product={product} />);
    expect(screen.getByText('Test Product')).toBeInTheDocument();
    expect(screen.getByText('$10.00')).toBeInTheDocument();
  });

  test.each([
    {
      name: 'Geometría sagrada',
      slug: 'sacred-geometry',
      asksForBase: false,
    },
    {
      name: 'Esencia floral',
      slug: 'flower-essence',
      asksForBase: true,
    },
    { name: 'Velas', slug: null, asksForBase: false },
  ])(
    'shows the category $name and offers a base only for flower essences',
    ({ name, slug, asksForBase }) => {
      render(
        <ProductDetails
          product={{
            id: '1',
            name: 'Producto',
            description: '',
            categoryId: 'cat1',
            priceCents: 1_000,
            stock: 5,
            minStock: 5,
            isActive: true,
            imageBase64: '',
            createdAt: new Date(),
            updatedAt: new Date(),
            category: {
              id: 'cat1',
              name,
              defaultName: 'Any name',
              description: '',
              slug,
              createdAt: new Date(),
              updatedAt: new Date(),
            },
          }}
        />,
      );

      expect(screen.getByText(name)).toBeInTheDocument();
      expect(screen.queryAllByText('base.label')).toHaveLength(
        asksForBase ? 1 : 0,
      );
    },
  );
});

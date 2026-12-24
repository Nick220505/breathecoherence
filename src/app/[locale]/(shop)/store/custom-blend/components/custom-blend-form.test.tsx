import { render, screen, cleanup } from '@testing-library/react';
import { describe, expect, test, vi, afterEach } from 'vitest';

import { CustomBlendForm } from './custom-blend-form';

vi.mock('next-intl', () => ({
  useLocale: () => 'en',
  useTranslations: () => (key: string) => key,
}));

vi.mock('@/components/providers/cart-provider', () => ({
  useCart: () => ({
    addToCart: vi.fn(),
  }),
}));

vi.mock('next/image', () => ({
  default: () => <div data-testid="next-image" />,
}));

vi.mock('@/i18n/navigation', () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
}));

describe('CustomBlendForm', () => {
  afterEach(() => {
    cleanup();
  });

  test('renders custom blend form', () => {
    const flowerEssences = [
      {
        id: '1',
        name: 'Essence 1',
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
          name: 'Category',
          description: '',
          slug: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      },
    ];
    render(<CustomBlendForm flowerEssences={flowerEssences} />);
    expect(screen.getByText('title')).toBeInTheDocument();
  });
});

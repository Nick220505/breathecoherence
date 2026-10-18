import '@testing-library/jest-dom/vitest';
import { describe, expect, test, vi, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';

import { CartButton } from './cart-button';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => 'en',
}));

vi.mock('@/i18n/routing', () => ({
  useRouter: () => ({
    push: vi.fn(),
  }),
}));

vi.mock('@/components/providers/cart-provider', () => ({
  useCart: () => ({
    cart: [],
    isCartOpen: false,
    setIsCartOpen: vi.fn(),
    removeFromCart: vi.fn(),
    updateQuantity: vi.fn(),
    getTotalPrice: () => 0,
    getTotalItems: () => 0,
  }),
}));

vi.mock('next/image', () => ({
  default: () => <div data-testid="next-image" />,
}));

describe('CartButton', () => {
  afterEach(() => {
    cleanup();
  });

  test('renders cart button', () => {
    render(<CartButton />);
    expect(screen.getByRole('button')).toBeInTheDocument();
  });
});

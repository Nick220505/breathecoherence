import '@testing-library/jest-dom/vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { describe, expect, test, vi, afterEach } from 'vitest';

import { CheckoutSuccess } from './checkout-success';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => 'en',
}));

vi.mock('next/navigation', () => ({
  useSearchParams: () => ({
    get: () => null,
  }),
}));

vi.mock('@/components/providers/cart-provider', () => ({
  useCart: () => ({
    cart: [],
    removeFromCart: vi.fn(),
  }),
}));

vi.mock('@/i18n/navigation', () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
}));

describe('CheckoutSuccess', () => {
  afterEach(() => {
    cleanup();
  });

  test('renders checkout success component', () => {
    render(<CheckoutSuccess />);
    expect(screen.getByText('title')).toBeInTheDocument();
  });
});

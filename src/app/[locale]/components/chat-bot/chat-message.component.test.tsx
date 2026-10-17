import '@testing-library/jest-dom/vitest';
import { describe, expect, test, afterEach, vi } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';

import { ChatMessage } from './chat-message';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

vi.mock('motion/react', () => ({
  motion: {
    div: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  },
}));

vi.mock('react-markdown', () => ({
  default: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));

vi.mock('./product-recommendation', () => ({
  ProductRecommendation: () => (
    <div data-testid="product-recommendation">Product</div>
  ),
}));

afterEach(() => {
  cleanup();
});

describe('ChatMessage', () => {
  test('renders user message', () => {
    const mockMessage = {
      id: '1',
      role: 'user' as const,
      content: 'Hello',
      createdAt: new Date(),
    };

    render(<ChatMessage message={mockMessage} />);

    expect(screen.getByText('Hello')).toBeInTheDocument();
  });

  test('renders assistant message', () => {
    const mockMessage = {
      id: '1',
      role: 'assistant' as const,
      content: 'Hi there!',
      createdAt: new Date(),
    };

    render(<ChatMessage message={mockMessage} />);

    expect(screen.getByText('Hi there!')).toBeInTheDocument();
  });

  test('renders product recommendations when present', () => {
    const mockMessage = {
      id: '1',
      role: 'assistant' as const,
      content: 'Check these products',
      products: [
        {
          id: '1',
          name: 'Product 1',
          price: 100,
          imageBase64: null,
          category: undefined,
        },
      ],
      createdAt: new Date(),
    };

    render(<ChatMessage message={mockMessage} />);

    expect(screen.getByText('recommendedProducts')).toBeInTheDocument();
    expect(screen.getByTestId('product-recommendation')).toBeInTheDocument();
  });

  test('does not render product recommendations when not present', () => {
    const mockMessage = {
      id: '1',
      role: 'assistant' as const,
      content: 'No products',
      createdAt: new Date(),
    };

    render(<ChatMessage message={mockMessage} />);

    expect(screen.queryByText('recommendedProducts')).not.toBeInTheDocument();
    expect(
      screen.queryByTestId('product-recommendation'),
    ).not.toBeInTheDocument();
  });
});

import { render, screen, cleanup } from '@testing-library/react';
import { describe, expect, test, afterEach, vi } from 'vitest';

import type { Message } from '@/features/chat/types';

import { ChatMessage } from './chat-message';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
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
    const mockMessage: Message = {
      id: '1',
      role: 'user',
      content: 'Hello',
    };

    render(<ChatMessage message={mockMessage} />);

    expect(screen.getByText('Hello')).toBeInTheDocument();
  });

  test('renders assistant message', () => {
    const mockMessage: Message = {
      id: '1',
      role: 'assistant',
      content: 'Hi there!',
    };

    render(<ChatMessage message={mockMessage} />);

    expect(screen.getByText('Hi there!')).toBeInTheDocument();
  });

  test('never loads the images of an answer', () => {
    render(
      <ChatMessage
        message={{
          id: '1',
          role: 'assistant',
          content: 'Hi ![tracker](https://tracker.test/pixel.png)',
        }}
      />,
    );

    expect(screen.getByText('Hi')).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  test('renders product recommendations when present', () => {
    const mockMessage: Message = {
      id: '1',
      role: 'assistant',
      content: 'Check these products',
      products: [
        {
          id: '1',
          name: 'Product 1',
          priceCents: 10_000,
          stock: 5,
          imageUrl: null,
          category: null,
        },
      ],
    };

    render(<ChatMessage message={mockMessage} />);

    expect(screen.getByText('recommendedProducts')).toBeInTheDocument();
    expect(screen.getByTestId('product-recommendation')).toBeInTheDocument();
  });

  test('does not render product recommendations when not present', () => {
    const mockMessage: Message = {
      id: '1',
      role: 'assistant',
      content: 'No products',
    };

    render(<ChatMessage message={mockMessage} />);

    expect(screen.queryByText('recommendedProducts')).not.toBeInTheDocument();
    expect(
      screen.queryByTestId('product-recommendation'),
    ).not.toBeInTheDocument();
  });
});

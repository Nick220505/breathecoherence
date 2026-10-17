import '@testing-library/jest-dom/vitest';
import { describe, expect, test, afterEach, vi } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';

import { StoreHeader } from './store-header';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

vi.mock('motion/react', () => ({
  motion: {
    div: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  },
}));

afterEach(() => {
  cleanup();
});

describe('StoreHeader', () => {
  test('renders default store title when no category', () => {
    render(<StoreHeader />);

    expect(screen.getByText('title')).toBeInTheDocument();
  });

  test('renders default subtitle when no category', () => {
    render(<StoreHeader />);

    expect(screen.getByText('subtitle')).toBeInTheDocument();
  });

  test('renders category name when category is provided', () => {
    const mockCategory = {
      id: '1',
      name: 'Test Category',
      description: 'Test description',
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    render(<StoreHeader category={mockCategory} />);

    expect(screen.getByText('Test Category')).toBeInTheDocument();
  });

  test('renders category description when category is provided', () => {
    const mockCategory = {
      id: '1',
      name: 'Test Category',
      description: 'Test description',
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    render(<StoreHeader category={mockCategory} />);

    expect(screen.getByText('Test description')).toBeInTheDocument();
  });
});

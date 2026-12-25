import { render, screen, cleanup } from '@testing-library/react';
import { describe, expect, test, afterEach, vi } from 'vitest';

import { StoreHeader } from './store-header';

vi.mock('next-intl/server', () => ({
  getTranslations: async () => (key: string) => key,
}));

afterEach(() => {
  cleanup();
});

describe('StoreHeader', () => {
  test('renders default store title when no category', async () => {
    render(await StoreHeader({}));

    expect(screen.getByText('title')).toBeInTheDocument();
  });

  test('renders default subtitle when no category', async () => {
    render(await StoreHeader({}));

    expect(screen.getByText('subtitle')).toBeInTheDocument();
  });

  test('renders category name when category is provided', async () => {
    const mockCategory = {
      id: '1',
      name: 'Test Category',
      description: 'Test description',
      slug: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    render(await StoreHeader({ category: mockCategory }));

    expect(screen.getByText('Test Category')).toBeInTheDocument();
  });

  test('renders category description when category is provided', async () => {
    const mockCategory = {
      id: '1',
      name: 'Test Category',
      description: 'Test description',
      slug: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    render(await StoreHeader({ category: mockCategory }));

    expect(screen.getByText('Test description')).toBeInTheDocument();
  });
});

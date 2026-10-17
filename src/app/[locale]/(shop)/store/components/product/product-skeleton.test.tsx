import '@testing-library/jest-dom/vitest';
import { describe, expect, test, afterEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';

import { ProductSkeleton } from './product-skeleton';

afterEach(() => {
  cleanup();
});

describe('ProductSkeleton', () => {
  test('renders product skeleton with card structure', () => {
    const { container } = render(<ProductSkeleton />);

    const card = container.querySelector('[data-slot="card"]');
    expect(card).toBeInTheDocument();
  });

  test('renders skeleton elements', () => {
    const { container } = render(<ProductSkeleton />);

    const skeletons = container.querySelectorAll('[data-slot="skeleton"]');
    expect(skeletons.length).toBe(7);
  });
});

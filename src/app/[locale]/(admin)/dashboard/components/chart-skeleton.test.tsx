import '@testing-library/jest-dom/vitest';
import { render, cleanup } from '@testing-library/react';
import { describe, expect, test, afterEach } from 'vitest';

import { ChartSkeleton } from './chart-skeleton';

afterEach(() => {
  cleanup();
});

describe('ChartSkeleton', () => {
  test('renders chart skeleton with card structure', () => {
    const { container } = render(<ChartSkeleton />);

    const card = container.querySelector('[data-slot="card"]');
    expect(card).toBeInTheDocument();
  });

  test('renders skeleton elements', () => {
    const { container } = render(<ChartSkeleton />);

    const skeletons = container.querySelectorAll('[data-slot="skeleton"]');
    expect(skeletons.length).toBe(2);
  });
});

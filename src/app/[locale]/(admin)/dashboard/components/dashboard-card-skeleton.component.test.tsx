import '@testing-library/jest-dom/vitest';
import { describe, expect, test, afterEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';

import { DashboardCardSkeleton } from './dashboard-card-skeleton';

afterEach(() => {
  cleanup();
});

describe('DashboardCardSkeleton', () => {
  test('renders dashboard card skeleton', () => {
    const { container } = render(<DashboardCardSkeleton />);

    const card = container.querySelector('.bg-card');
    expect(card).toBeInTheDocument();
  });

  test('renders skeleton elements', () => {
    const { container } = render(<DashboardCardSkeleton />);

    const skeletons = container.querySelectorAll('[data-slot="skeleton"]');
    expect(skeletons.length).toBe(3);
  });
});

import '@testing-library/jest-dom/vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { describe, expect, test, vi, afterEach } from 'vitest';

import { SalesOverviewTooltip } from './sales-overview-tooltip';

global.ResizeObserver = vi.fn().mockImplementation(() => ({
  observe: vi.fn(),
  unobserve: vi.fn(),
  disconnect: vi.fn(),
}));

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => 'en',
}));

afterEach(() => {
  cleanup();
});

describe('SalesOverviewTooltip', () => {
  test('renders nothing when not active', () => {
    const { container } = render(
      <SalesOverviewTooltip active={false} payload={[]} label="Jan 1" />,
    );

    expect(container.firstChild).toBeNull();
  });

  test('renders tooltip with payload', () => {
    const mockPayload = [
      {
        value: 10_000,
        payload: {
          orders: 5,
        },
      },
    ];

    render(
      <SalesOverviewTooltip
        active={true}
        payload={mockPayload}
        label="Jan 1"
      />,
    );

    expect(screen.getByText('Jan 1')).toBeInTheDocument();
  });

  test('renders nothing with empty payload', () => {
    const { container } = render(
      <SalesOverviewTooltip active={true} payload={[]} label="Jan 1" />,
    );

    expect(container.firstChild).toBeNull();
  });
});

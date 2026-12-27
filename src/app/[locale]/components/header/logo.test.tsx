import { render, screen, cleanup } from '@testing-library/react';
import { describe, expect, test, afterEach, vi } from 'vitest';

import { Logo } from './logo';

vi.mock('@/i18n/navigation', () => ({
  Link: ({ children, ...props }: React.ComponentProps<'a'>) => (
    <a {...props}>{children}</a>
  ),
}));

afterEach(() => {
  cleanup();
});

describe('Logo', () => {
  test('renders logo link', () => {
    render(<Logo />);

    const link = screen.getByRole('link');
    expect(link).toBeInTheDocument();
    expect(link).toHaveAttribute('href', '/');
  });

  test('is named after the shop', () => {
    render(<Logo />);

    expect(
      screen.getByRole('link', { name: 'Breathe Coherence' }),
    ).toBeInTheDocument();
  });
});

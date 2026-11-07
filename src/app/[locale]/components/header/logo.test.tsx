import '@testing-library/jest-dom/vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { describe, expect, test, afterEach, vi } from 'vitest';

import { Logo } from './logo';

vi.mock('@/i18n/navigation', () => ({
  Link: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => (
    <div data-testid="mock-image" data-src={src} data-alt={alt} />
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

  test('renders logo image', () => {
    render(<Logo />);

    const image = screen.getByTestId('mock-image');
    expect(image).toBeInTheDocument();
    expect(image).toHaveAttribute('data-alt', 'Breathe Coherence');
  });
});

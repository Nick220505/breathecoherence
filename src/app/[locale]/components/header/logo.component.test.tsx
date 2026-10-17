import '@testing-library/jest-dom/vitest';
import { describe, expect, test, afterEach, vi } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';

import { Logo } from './logo';

vi.mock('@/i18n/routing', () => ({
  Link: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => (
    <img src={src} alt={alt} />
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

    const image = screen.getByAltText('Breathe Coherence');
    expect(image).toBeInTheDocument();
  });
});

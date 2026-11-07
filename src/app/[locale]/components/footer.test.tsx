import '@testing-library/jest-dom/vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { describe, expect, test, afterEach, vi } from 'vitest';

import { Footer } from './footer';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

vi.mock('@/i18n/navigation', () => ({
  Link: ({ children, href }: { children: React.ReactNode; href: unknown }) => (
    <a href={String(href)}>{children}</a>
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

describe('Footer', () => {
  test('renders footer with copyright', () => {
    render(<Footer />);

    const currentYear = new Date().getFullYear();
    expect(
      screen.getByText((content) =>
        content.includes(`${currentYear} Breathe Coherence.`),
      ),
    ).toBeInTheDocument();
  });

  test('renders navigation links', () => {
    render(<Footer />);

    expect(screen.getByText('nav.sacredGeometry')).toBeInTheDocument();
    expect(screen.getByText('nav.flowerEssences')).toBeInTheDocument();
  });

  test('renders logo link', () => {
    render(<Footer />);

    const logo = screen.getByTestId('mock-image');
    expect(logo).toBeInTheDocument();
    expect(logo).toHaveAttribute('data-alt', 'Breathe Coherence');
  });
});

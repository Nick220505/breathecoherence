import '@testing-library/jest-dom/vitest';
import { describe, expect, test, afterEach, vi } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';

import { Footer } from './footer';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

vi.mock('@/i18n/routing', () => ({
  Link: ({ children, href }: { children: React.ReactNode; href: unknown }) => (
    <a href={String(href)}>{children}</a>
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

    const logo = screen.getByAltText('Breathe Coherence');
    expect(logo).toBeInTheDocument();
  });
});

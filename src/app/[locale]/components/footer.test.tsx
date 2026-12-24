import { render, screen, cleanup } from '@testing-library/react';
import { describe, expect, test, afterEach, vi } from 'vitest';

import { Footer } from './footer';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

vi.mock('@/i18n/navigation', () => ({
  Link: ({ children, href }: { children: React.ReactNode; href: unknown }) => (
    <a href={typeof href === 'string' ? href : JSON.stringify(href)}>
      {children}
    </a>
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
    render(<Footer currentYear={2027} />);

    expect(
      screen.getByText((content) =>
        content.includes('2027 Breathe Coherence.'),
      ),
    ).toBeInTheDocument();
  });

  test('renders navigation links', () => {
    render(<Footer currentYear={2027} />);

    expect(screen.getByText('nav.sacredGeometry')).toBeInTheDocument();
    expect(screen.getByText('nav.flowerEssences')).toBeInTheDocument();
  });

  test('links to the categories by a value that survives a rename', () => {
    render(<Footer currentYear={2027} />);

    expect(
      screen.getByText('nav.sacredGeometry').closest('a')?.getAttribute('href'),
    ).toContain('sacred-geometry');
    expect(
      screen.getByText('nav.flowerEssences').closest('a')?.getAttribute('href'),
    ).toContain('flower-essence');
  });

  test('renders logo link', () => {
    render(<Footer currentYear={2027} />);

    const logo = screen.getByTestId('mock-image');
    expect(logo).toBeInTheDocument();
    expect(logo).toHaveAttribute('data-alt', 'Breathe Coherence');
  });
});

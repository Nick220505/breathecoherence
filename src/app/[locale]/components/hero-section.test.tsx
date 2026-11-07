import '@testing-library/jest-dom/vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { describe, expect, test, afterEach, vi } from 'vitest';

import { HeroSection } from './hero-section';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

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

vi.mock('motion/react', () => ({
  motion: {
    div: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
    h1: ({ children }: { children: React.ReactNode }) => <h1>{children}</h1>,
    p: ({ children }: { children: React.ReactNode }) => <p>{children}</p>,
  },
}));

afterEach(() => {
  cleanup();
});

describe('HeroSection', () => {
  test('renders hero section with title', () => {
    render(<HeroSection />);

    expect(screen.getByText('title')).toBeInTheDocument();
  });

  test('renders hero section with subtitle', () => {
    render(<HeroSection />);

    expect(screen.getByText('subtitle')).toBeInTheDocument();
  });

  test('renders CTA button', () => {
    render(<HeroSection />);

    const button = screen.getByRole('link');
    expect(button).toBeInTheDocument();
    expect(button).toHaveAttribute('href', '/store');
  });
});

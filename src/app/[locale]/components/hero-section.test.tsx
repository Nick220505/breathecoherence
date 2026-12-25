import { render, screen, cleanup } from '@testing-library/react';
import { describe, expect, test, afterEach, vi } from 'vitest';

import { HeroSection } from './hero-section';

vi.mock('next-intl/server', () => ({
  getTranslations: async () => (key: string) => key,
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

afterEach(() => {
  cleanup();
});

describe('HeroSection', () => {
  test('renders hero section with title', async () => {
    render(await HeroSection());

    expect(screen.getByText('title')).toBeInTheDocument();
  });

  test('renders hero section with subtitle', async () => {
    render(await HeroSection());

    expect(screen.getByText('subtitle')).toBeInTheDocument();
  });

  test('renders CTA button', async () => {
    render(await HeroSection());

    const button = screen.getByRole('link');
    expect(button).toBeInTheDocument();
    expect(button).toHaveAttribute('href', '/store');
  });
});
